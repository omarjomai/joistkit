import { expect, test, type Browser, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';

// Flows 1–3 end to end (spec 006 FR-022, SC-001, SC-004, SC-005), once in English and once in
// Arabic, against the running app, its database and the local mail catcher (Mailpit): sign up with
// an organization, sign out and in, invite an address, read the email through Mailpit's HTTP API,
// and accept the invitation as a new person. Nothing leaves the machine.
const MAILPIT = `http://localhost:${process.env.MAILPIT_PORT ?? '58025'}`;

const texts = {
  en: { signUp: 'Sign up', signIn: 'Sign in', signOut: 'Sign out', invite: 'Send the invitation', accept: 'Accept and join', invitations: 'Invitations', inviteSomeone: 'Invite someone' },
  ar: { signUp: 'إنشاء الحساب', signIn: 'تسجيل الدخول', signOut: 'تسجيل الخروج', invite: 'إرسال الدعوة', accept: 'قبول والانضمام', invitations: 'الدعوات', inviteSomeone: 'دعوة شخص' },
} as const;
const headerSignUp = { en: 'Sign up', ar: 'إنشاء حساب' } as const;
const unique = () => randomBytes(4).toString('hex');

async function fill(page: Page, values: Record<string, string>): Promise<void> {
  for (const [name, value] of Object.entries(values)) {
    const field = page.locator(`[name="${name}"]`);
    if ((await field.evaluate((el) => el.tagName)) === 'SELECT') await field.selectOption(value);
    else await field.fill(value);
  }
}

/** The newest email to the address, read through Mailpit's HTTP API; waits up to 30 s (SC-004). */
async function emailTo(address: string): Promise<{ text: string; waitedMs: number }> {
  const started = Date.now();
  while (Date.now() - started < 30_000) {
    const search = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`)).json()) as { messages?: { ID: string }[] };
    const id = search.messages?.[0]?.ID;
    if (id !== undefined) {
      const message = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text: string };
      return { text: message.Text, waitedMs: Date.now() - started };
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no email to ${address} within 30 s`);
}

async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

for (const lang of ['en', 'ar'] as const) {
  test(`flows 1–3 in ${lang === 'en' ? 'English' : 'Arabic'}: sign up, invite by email, accept as a new person`, async ({ browser }) => {
    test.setTimeout(120_000);
    const t = texts[lang];
    const id = unique();
    const owner = { name: `Owner ${id}`, email: `owner-${id}@example.test`, password: `pw-${randomBytes(9).toString('base64url')}` };
    const organizationName = lang === 'en' ? `Blue Desk ${id}` : `فريق ${id}`;

    // Flow 1: sign up with an organization (SC-005: within 2 minutes), sign out, sign in (within 30 s).
    const page = await newPage(browser);
    let started = Date.now();
    await page.goto('/sign-up');
    if (lang === 'ar') await page.getByRole('button', { name: 'العربية' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await fill(page, { name: owner.name, email: owner.email, password: owner.password, language: lang, organizationName });
    await page.getByRole('button', { name: t.signUp }).click();
    await expect(page).toHaveURL(/\/organizations\/[0-9a-f-]{36}$/);
    await expect(page.getByText(organizationName).first()).toBeVisible();
    expect(Date.now() - started).toBeLessThan(120_000);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');

    await page.getByRole('button', { name: t.signOut }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    started = Date.now();
    await fill(page, { email: owner.email, password: owner.password });
    await page.getByRole('button', { name: t.signIn }).click();
    await expect(page).toHaveURL(/\/organizations\/[0-9a-f-]{36}$/);
    expect(Date.now() - started).toBeLessThan(30_000);

    // Flow 2: invite an address; the email arrives in Mailpit within 30 s (SC-004).
    const invitee = { name: `Invitee ${id}`, email: `invitee-${id}@example.test`, password: `pw-${randomBytes(9).toString('base64url')}` };
    // Through the header's link and the list page's action, as a person would.
    await page.getByRole('link', { name: t.invitations }).click();
    await expect(page).toHaveURL(/\/invitations$/);
    await page.getByRole('button', { name: t.inviteSomeone }).click();
    await expect(page).toHaveURL(/\/invitations\/new$/);
    await fill(page, { email: invitee.email, role: 'member' });
    await page.getByRole('button', { name: t.invite }).click();
    await expect(page).toHaveURL(/\/invitations\/[0-9a-f-]{36}$/);
    const { text, waitedMs } = await emailTo(invitee.email);
    expect(waitedMs).toBeLessThan(30_000);
    const link = /https?:\/\/\S+\/invitations\/accept\/[\w-]+/.exec(text)?.[0];
    expect(link, 'the invitation link').toBeDefined();
    expect(text).toContain(organizationName);

    // Flow 3: a new person opens the link, signs up from it (no organization name) and joins.
    const guest = await newPage(browser);
    if (lang === 'ar') {
      await guest.goto('/sign-in');
      await guest.getByRole('button', { name: 'العربية' }).click();
    }
    const acceptPath = new URL(link as string).pathname;
    await guest.goto(acceptPath);
    await expect(guest.getByText(organizationName)).toBeVisible();
    await guest.getByRole('button', { name: t.accept }).click();
    await expect(guest).toHaveURL(/\/sign-in\?next=/);
    await guest.getByRole('link', { name: headerSignUp[lang] }).click();
    await expect(guest).toHaveURL(/\/sign-up\/invited\?next=/);
    await expect(guest.locator('[name="organizationName"]')).toHaveCount(0);
    await fill(guest, { name: invitee.name, email: invitee.email, password: invitee.password, language: lang });
    await guest.getByRole('button', { name: t.signUp }).click();
    await expect(guest).toHaveURL(new RegExp(`${acceptPath}$`));
    await guest.getByRole('button', { name: t.accept }).click();
    await expect(guest).toHaveURL(/\/organizations\/[0-9a-f-]{36}$/);
    await expect(guest.getByText(organizationName).first()).toBeVisible();
  });
}
