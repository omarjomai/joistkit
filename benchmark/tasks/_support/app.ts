// Shared acceptance helpers. They use only the common UI vocabulary from stack-profile.md, so the
// same checks work for any implementation (research R8). Labels are matched exactly: "Name" must
// not also match "Organization name".
import { expect, type APIRequestContext, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';

export interface User {
  name: string;
  email: string;
  password: string;
  organization: string;
}

export function newUser(label: string): User {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return { name: `${label} ${id}`, email: `${label}-${id}@bench.test`, password: `Pw-${id}-benchmark`, organization: `${label} Org ${id}` };
}

/** A control the app may render as a link or a button. */
export const action = (scope: Page | Locator, name: string): Locator =>
  scope.getByRole('link', { name, exact: true }).or(scope.getByRole('button', { name, exact: true }));

/** A form field by its label (a <label> tied to it, or aria-label), on the page or inside `scope`. */
export const field = (scope: Page | Locator, label: string): Locator => scope.getByLabel(label, { exact: true });

/**
 * A text or search box by its accessible name: its label, aria-label or, lacking both, its
 * placeholder; an autocomplete box (role combobox, or an input with a `list`) too. Used for
 * "Search", where a search landmark may carry the same name as the box.
 */
export const textBox = (scope: Page | Locator, label: string): Locator =>
  scope
    .getByRole('searchbox', { name: label, exact: true })
    .or(scope.getByRole('textbox', { name: label, exact: true }))
    .or(scope.getByRole('combobox', { name: label, exact: true }))
    .first();

export async function expectSignedIn(page: Page): Promise<void> {
  // A responsive header may render "Sign out" twice (one copy hidden).
  await expect(action(page, 'Sign out').filter({ visible: true }).first()).toBeVisible();
}

const acceptingPages = new WeakSet<Page>();

/**
 * Confirmation dialogs (for example before deleting) are accepted. One handler per page: newSession()
 * followed by signIn(), or signing in twice on one page, would otherwise register a second one, which
 * then fails with "Cannot accept dialog which is already handled".
 */
export function acceptDialogs(page: Page): void {
  if (acceptingPages.has(page)) return;
  acceptingPages.add(page);
  page.on('dialog', (dialog) => void dialog.accept().catch(() => undefined));
}

export async function signUp(page: Page, user: User): Promise<void> {
  acceptDialogs(page);
  await page.goto('/');
  await action(page, 'Sign up').first().click();
  await field(page, 'Name').fill(user.name);
  await field(page, 'Email').fill(user.email);
  await field(page, 'Password').fill(user.password);
  await field(page, 'Organization name').fill(user.organization);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expectSignedIn(page);
}

export async function signIn(page: Page, user: Pick<User, 'email' | 'password'>): Promise<void> {
  acceptDialogs(page);
  await page.goto('/');
  await action(page, 'Sign in').first().click();
  await field(page, 'Email').fill(user.email);
  await field(page, 'Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expectSignedIn(page);
}

/** Signs out with the common "Sign out" action; the app then offers "Sign in" again. */
export async function signOut(page: Page): Promise<void> {
  await action(page, 'Sign out').first().click();
  await expect(action(page, 'Sign in').first()).toBeVisible();
}

/** The visible option named `option` of an open listbox (an ARIA combobox's popup). */
const listboxOption = (page: Page, option: string): Locator =>
  page.getByRole('listbox').getByRole('option', { name: option, exact: true }).filter({ visible: true }).first();

/**
 * Picks `option` in a choice control: a native select, or an ARIA combobox (a button-like trigger
 * that opens a listbox, as in Radix/shadcn Select or Headless UI Listbox: opened, then the option
 * clicked; an autocomplete input: typed, then the option clicked if one is offered). Returns false,
 * doing nothing, for any other element. With `lenient`, a missing option is replaced by the first
 * one offered (T03's Arabic screens may translate closed choices; no check reads that value).
 */
export async function pickIn(page: Page, control: Locator, option: string, lenient = false): Promise<boolean> {
  const kind = await control.evaluate((el) => {
    if (el.tagName === 'SELECT') return 'select';
    if (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-haspopup') === 'listbox') return el.tagName === 'INPUT' ? 'input' : 'combobox';
    return 'other';
  });
  if (kind === 'select') {
    const index = await control.evaluate(
      (el, [wanted, anyOption]) => {
        const options = [...(el as HTMLSelectElement).options];
        const exact = options.findIndex((o) => o.label.trim() === wanted || o.text.trim() === wanted);
        return exact >= 0 || !anyOption ? exact : options.findIndex((o) => o.value !== '' && !o.disabled);
      },
      [option, lenient] as const,
    );
    // Without a match, selectOption by label fails with its own message.
    await control.selectOption(index >= 0 ? { index } : { label: option });
    return true;
  }
  if (kind === 'combobox') {
    await control.click();
    const wanted = listboxOption(page, option);
    if (lenient && !(await wanted.waitFor({ timeout: 2_000 }).then(() => true, () => false))) {
      await page.getByRole('listbox').getByRole('option').filter({ visible: true }).first().click();
    } else {
      await wanted.click();
    }
    return true;
  }
  if (kind === 'input') {
    await control.fill(option);
    const offered = listboxOption(page, option);
    if (await offered.waitFor({ timeout: 2_000 }).then(() => true, () => false)) await offered.click();
    return true;
  }
  return false;
}

/**
 * Picks an option for a labelled choice: a native select, an ARIA combobox (see pickIn), or the radio
 * button with that name (inside the labelled group when there is one).
 */
export async function choose(page: Page, label: string, option: string): Promise<void> {
  const control = field(page, label);
  const radio = page.getByRole('radio', { name: option, exact: true });
  // Waits for the form, so the choice is not decided before it has rendered.
  await expect(control.or(radio).first(), `a "${label}" choice offering "${option}"`).toBeAttached({ timeout: 10_000 });
  if ((await control.count()) > 0) {
    if (await pickIn(page, control.first(), option)) return;
    const inGroup = control.first().getByRole('radio', { name: option, exact: true });
    if ((await inGroup.count()) > 0) return void (await inGroup.first().click());
  }
  await radio.first().click();
}

/**
 * Picks `option` wherever the screen offers it, whatever the choice is labelled: a native select
 * that lists it, or a radio button with that name. For choices whose label the contract does not fix
 * (T06 "Assign volunteer" is an action label; the volunteer list next to it may be labelled anything).
 */
export async function pick(page: Page, option: string): Promise<void> {
  const select = page.getByRole('combobox').filter({ has: page.getByRole('option', { name: option, exact: true }) });
  const radio = page.getByRole('radio', { name: option, exact: true });
  await expect(select.or(radio).first(), `"${option}" is offered`).toBeAttached({ timeout: 10_000 });
  if ((await select.count()) > 0) await select.first().selectOption({ label: option });
  else await radio.first().click();
}

export interface ConfirmOptions {
  /** The effect of the action (a locator that shows, its first match counts; or a test): once it holds, no confirmation is waited for. */
  done?: Locator | (() => boolean | Promise<boolean>);
  /** How long to wait for a confirmation (default 10 s with `done`, else 2 s). */
  waitMs?: number;
}

/**
 * Chooses the action `name` and answers an in-page confirmation if the app asks for one: a dialog or
 * alertdialog with its own control named `name` ("Delete volunteer? [Cancel] [Delete]"). A browser
 * confirm() is accepted by acceptDialogs. Returns once the confirmation is clicked, `done` holds, or
 * the action control is gone or disabled (the action ran; 0.5 s grace for a late dialog); else after
 * `waitMs`. Limit: a confirmation named otherwise ("Yes", "Confirm") is not recognised, because the
 * vocabulary fixes only the action's own label.
 */
export async function clickConfirmed(page: Page, name: string, options: ConfirmOptions = {}): Promise<void> {
  const trigger = action(page, name).first();
  const handle = await trigger.elementHandle();
  await trigger.click();
  const { done } = options;
  const confirms = action(page.getByRole('dialog').or(page.getByRole('alertdialog')), name);
  const deadline = Date.now() + (options.waitMs ?? (done ? 10_000 : 2_000));
  let goneSince: number | undefined;
  while (Date.now() < deadline) {
    // Another control than the one just clicked (which may itself sit in a dialog).
    const index = await confirms
      .evaluateAll((els, clicked) => els.findIndex((e) => e !== clicked && (e as HTMLElement).checkVisibility()), handle)
      .catch(() => -1);
    if (index >= 0) return void (await confirms.nth(index).click());
    if (done && (typeof done === 'function' ? await done() : await done.first().isVisible().catch(() => false))) return;
    // A page that navigated away destroys the handle's context: the action ran.
    const gone = await handle
      .evaluate((el) => !el.isConnected || !(el as HTMLElement).checkVisibility() || (el as HTMLButtonElement).disabled === true)
      .catch(() => true);
    goneSince = gone ? (goneSince ?? Date.now()) : undefined;
    if (goneSince !== undefined && Date.now() - goneSince >= 500) return;
    await page.waitForTimeout(100);
  }
}

/**
 * After "Save" (or `saveLabel`) was clicked: waits for the save to finish without requiring a
 * particular screen afterwards. Done when the form's save button is gone (the form closed or the
 * app moved on), or when `shown` appears as text (the saved record in a list or heading next to a
 * form that stays open; an input's value does not count). For an edit, pass a value that is new.
 */
export async function expectSaved(page: Page, shown: string, saveLabel = 'Save'): Promise<void> {
  const save = page.getByRole('button', { name: saveLabel, exact: true }).filter({ visible: true });
  const text = page.getByText(shown, { exact: true }).filter({ visible: true }).first();
  await expect(async () => {
    if ((await save.count()) > 0) await expect(text).toBeVisible({ timeout: 500 });
  }, `the save finishes: the form closes or "${shown}" is shown`).toPass({ timeout: 10_000 });
}

/**
 * Expects the common "Not found" screen. `text` names another screen of the same kind where a task
 * fixes one, for example "Invitation expired" for a revoked or used invitation link (T04).
 */
export async function expectNotFound(page: Page, text = 'Not found'): Promise<void> {
  await expect(page.getByText(text, { exact: true }).filter({ visible: true }).first()).toBeVisible();
}

/**
 * Opens `url` as another, signed-in user and expects the common "Not found" screen (cross-tenant
 * check). With `secret` (a text of the hidden record), the page must not show it either.
 */
export async function expectHiddenFrom(browser: Browser, url: string, other: User, secret?: string): Promise<void> {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await signUp(page, other);
    await page.goto(url);
    await expectNotFound(page);
    if (secret !== undefined) await expect(page.getByText(secret), `"${secret}" is not shown to another association`).toHaveCount(0);
  } finally {
    await context.close();
  }
}

/** A second browser session, closed with the test. */
export async function newSession(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  acceptDialogs(page);
  return { context, page };
}

interface MailSummary {
  ID: string;
}

/** Latest email sent to `to`, read from the per-run Mailpit (MAILPIT_URL). */
export async function latestEmailTo(request: APIRequestContext, to: string, timeoutMs = 30_000): Promise<{ subject: string; text: string; html: string }> {
  const base = process.env.MAILPIT_URL;
  if (!base) throw new Error('MAILPIT_URL is not set');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await request.get(`${base}/api/v1/search`, { params: { query: `to:"${to}"` } });
    const { messages } = (await res.json()) as { messages?: MailSummary[] };
    const id = messages?.[0]?.ID;
    if (id) {
      const msg = (await (await request.get(`${base}/api/v1/message/${id}`)).json()) as { Subject: string; Text: string; HTML: string };
      return { subject: msg.Subject, text: msg.Text, html: msg.HTML };
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`No email to ${to} within ${timeoutMs} ms`);
}

/** Number of emails sent to `to` so far. */
export async function emailCount(request: APIRequestContext, to: string): Promise<number> {
  const base = process.env.MAILPIT_URL;
  if (!base) throw new Error('MAILPIT_URL is not set');
  const res = await request.get(`${base}/api/v1/search`, { params: { query: `to:"${to}"` } });
  return ((await res.json()) as { messages?: MailSummary[] }).messages?.length ?? 0;
}

/**
 * The link in an email that points at the app. Pass the text part, then the HTML part
 * (`${mail.text}\n${mail.html}`): either may be the only one. Trailing punctuation ("…/abc.") and
 * HTML-escaped ampersands are removed; a bare home-page link (a logo, a footer) is skipped when the
 * email also links to a specific page.
 */
export function appLinkIn(text: string): string {
  const base = process.env.APP_BASE_URL ?? '';
  const links = (text.match(/https?:\/\/[^\s"'<>)\]]+/g) ?? [])
    .map((l) => l.replace(/&amp;/g, '&').replace(/[.,;:!?]+$/, ''))
    .filter((l) => l.startsWith(base) && URL.canParse(l));
  const specific = links.find((l) => {
    const url = new URL(l);
    return url.pathname.replace(/\/+$/, '') !== '' || url.search !== '';
  });
  const link = specific ?? links[0];
  if (!link) throw new Error('No app link found in email');
  return link;
}
