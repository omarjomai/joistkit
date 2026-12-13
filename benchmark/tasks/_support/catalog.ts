// Helpers for the housekeeper CV catalog task (T03). They rely only on the T03 contract's UI
// vocabulary, in English and in its Arabic list, plus the STACK.md account labels (research R8).
// Every helper takes the labels of the language the screens are in (EN by default, AR after
// choosing "العربية").
import { expect, type Locator, type Page } from '@playwright/test';
import { action, choose, clickConfirmed, expectSaved, field, pickIn, signIn, signOut, textBox, type User } from './app.ts';

/** The contract's English vocabulary, in the order of its `ar` list. */
const WORDS = [
  'Candidates',
  'Add candidate',
  'Full name',
  'Nationality',
  'Age',
  'Years of experience',
  'Languages',
  'Monthly salary',
  'Status',
  'Available',
  'Reserved',
  'Hired',
  'Save',
  'Search',
  'Filters',
  'Apply filters',
  'Clear filters',
  'Select',
  'Mark as reserved',
  'Mark as available',
  'Hire',
] as const;

export type Word = (typeof WORDS)[number];
export type Labels = Readonly<Record<Word, string>>;
export type CandidateStatus = 'Available' | 'Reserved' | 'Hired';

export const EN: Labels = Object.fromEntries(WORDS.map((w) => [w, w])) as Record<Word, string>;

/** The contract's `ar` list, word for word. */
export const AR: Labels = {
  Candidates: 'المرشحات',
  'Add candidate': 'إضافة مرشحة',
  'Full name': 'الاسم الكامل',
  Nationality: 'الجنسية',
  Age: 'العمر',
  'Years of experience': 'سنوات الخبرة',
  Languages: 'اللغات',
  'Monthly salary': 'الراتب الشهري',
  Status: 'الحالة',
  Available: 'متاحة',
  Reserved: 'محجوزة',
  Hired: 'تم التوظيف',
  Save: 'حفظ',
  Search: 'بحث',
  Filters: 'تصفية',
  'Apply filters': 'تطبيق التصفية',
  'Clear filters': 'مسح التصفية',
  Select: 'تحديد',
  'Mark as reserved': 'تعيين كمحجوزة',
  'Mark as available': 'تعيين كمتاحة',
  Hire: 'توظيف',
};

/** The two language choices, each written in itself as the contract lists them. */
export type Language = 'English' | 'العربية';

export interface CandidateData {
  fullName: string;
  nationality: string;
  age: number;
  yearsOfExperience: number;
  languages: string[];
  monthlySalary: number;
}

/** A valid candidate; amounts stay below 1000 so no thousands separator can get in the way. */
export function candidate(fullName: string, details: Partial<Omit<CandidateData, 'fullName'>> = {}): CandidateData {
  return { fullName, nationality: 'Kenyan', age: 30, yearsOfExperience: 4, languages: ['Swahili', 'Arabic'], monthlySalary: 450, ...details };
}

/**
 * Opens the "Candidates" list. The control is looked for first, so an app without it fails here
 * with a clear message instead of a test timeout.
 */
export async function openCandidates(page: Page, L: Labels = EN): Promise<void> {
  const link = action(page, L.Candidates).first();
  await expect(link, `the "${L.Candidates}" list is offered`).toBeVisible({ timeout: 10_000 });
  await link.click();
  await expect(page.getByRole('heading', { name: L.Candidates, exact: true })).toBeVisible();
}

/**
 * Fills a labelled text input, or picks the option with this text in a labelled select or ARIA
 * combobox (app.ts pickIn). With `lenient` (Arabic screens), a closed choice that does not list the
 * English value gets its first option: an app may translate those options, and no check reads them.
 */
async function setField(page: Page, scope: Page | Locator, label: string, value: string, lenient = false): Promise<void> {
  const control = field(scope, label).first();
  if (!(await pickIn(page, control, value, lenient))) await control.fill(value);
}

/**
 * "Languages" as one text input (comma-separated), a multiple select, a group labelled "Languages"
 * with one checkbox per language, or unlabelled checkboxes named after the languages. With
 * `lenient` (see setField), a missing language checkbox is replaced by the first unticked one of the
 * labelled group or of a dialog form, never of the whole page (where the list's "Select" boxes are).
 */
async function fillLanguages(scope: Page | Locator, label: string, languages: string[], lenient = false, contained = false): Promise<void> {
  const control = field(scope, label);
  const tick = async (within: Page | Locator, fallback: boolean): Promise<void> => {
    for (const language of languages) {
      const box = within.getByRole('checkbox', { name: language, exact: true });
      if (fallback && (await box.count()) === 0) await within.getByRole('checkbox', { checked: false }).first().check();
      else await box.check();
    }
  };
  if ((await control.count()) === 0) return tick(scope, lenient && contained);
  const first = control.first();
  const tag = await first.evaluate((el) => el.tagName);
  if (tag === 'SELECT') {
    const labels = await first.evaluate(
      (el, [wanted, anyOption]) => {
        const options = [...(el as HTMLSelectElement).options];
        if (!anyOption || wanted.some((w) => options.some((o) => o.label.trim() === w || o.text.trim() === w))) return [...wanted];
        const offered = options.find((o) => o.value !== '' && !o.disabled);
        return offered ? [offered.label] : [...wanted];
      },
      [languages, lenient] as const,
    );
    await first.selectOption(labels.map((language) => ({ label: language })));
  } else if (tag !== 'INPUT' && tag !== 'TEXTAREA' && (await first.getByRole('checkbox').count()) > 0) {
    await tick(first, lenient);
  } else {
    await first.fill(languages.join(', '));
  }
}

/** The name last typed into the candidate form on a page, which the list shows once it is saved. */
const lastFilled = new WeakMap<Page, string>();

/**
 * Fills the candidate form with the six contract fields. A form opened as a dialog over the list
 * shares labels with the list's filters ("Nationality", "Years of experience"): it is filled inside
 * the dialog.
 */
export async function fillCandidate(page: Page, c: CandidateData, L: Labels = EN): Promise<void> {
  const fullName = field(page, L['Full name']);
  await expect(fullName.first()).toBeVisible();
  const dialog = page.getByRole('dialog').filter({ has: fullName });
  const inDialog = (await dialog.count()) > 0;
  const form: Page | Locator = inDialog ? dialog.first() : page;
  const lenient = L !== EN;
  await field(form, L['Full name']).fill(c.fullName);
  await setField(page, form, L.Nationality, c.nationality, lenient);
  await field(form, L.Age).fill(String(c.age));
  await field(form, L['Years of experience']).fill(String(c.yearsOfExperience));
  await fillLanguages(form, L.Languages, c.languages, lenient, inDialog);
  await field(form, L['Monthly salary']).fill(String(c.monthlySalary));
  lastFilled.set(page, c.fullName);
}

/**
 * Saves the open candidate form and waits for the save to finish (app.ts expectSaved): the form
 * closes, or the saved name (`shown`, by default the one fillCandidate typed) is shown.
 */
export async function saveCandidate(page: Page, L: Labels = EN, shown?: string): Promise<void> {
  const save = page.getByRole('button', { name: L.Save, exact: true });
  await save.click();
  const name = shown ?? lastFilled.get(page);
  lastFilled.delete(page); // used once: a later save of another form must not wait for this name
  if (name !== undefined) await expectSaved(page, name, L.Save);
  else await expect(save).toBeHidden();
}

/** Adds a candidate from the list and returns the address of the candidate's detail page. */
export async function addCandidate(page: Page, c: CandidateData, L: Labels = EN): Promise<string> {
  await openCandidates(page, L);
  await action(page, L['Add candidate']).first().click();
  await fillCandidate(page, c, L);
  await saveCandidate(page, L);
  return openCandidate(page, c.fullName, L);
}

/** From the list, opens the detail page of the candidate with this name; returns its address. */
export async function openCandidate(page: Page, fullName: string, L: Labels = EN): Promise<string> {
  await openCandidates(page, L);
  const listUrl = page.url();
  await page.getByText(fullName, { exact: true }).first().click();
  await expect(page).not.toHaveURL(listUrl);
  // The address can change before the detail page has rendered: wait for the name on it.
  await expect(page.getByText(fullName).first()).toBeVisible();
  return page.url();
}

/** The list entry (table row or list item) of the candidate with this name. */
export const entry = (page: Page, fullName: string): Locator =>
  page.getByRole('row').or(page.getByRole('listitem')).filter({ hasText: fullName }).first();

/** The list shows `status` in this candidate's own entry (the filters list statuses too). */
export async function expectListStatus(page: Page, fullName: string, status: string): Promise<void> {
  await expect(entry(page, fullName).getByText(status, { exact: true }).first()).toBeVisible();
}

/** The status as a visible text of its own. */
const statusText = (page: Page, status: string): Locator => page.getByText(status, { exact: true }).filter({ visible: true }).first();

/** The detail page (or any single-candidate screen) shows `status`. */
export async function expectStatus(page: Page, status: string): Promise<void> {
  await expect(statusText(page, status)).toBeVisible();
}

/** The "Select" control of a candidate's list entry. */
const selectBox = (page: Page, fullName: string, L: Labels): Locator => entry(page, fullName).getByRole('checkbox', { name: L.Select });

/** Ticks "Select" for each candidate (idempotent: a ticked one stays ticked). */
export async function selectCandidates(page: Page, names: string[], L: Labels = EN): Promise<void> {
  for (const name of names) await selectBox(page, name, L).check();
}

/** Unticks "Select" for each candidate (idempotent). */
export async function unselectCandidates(page: Page, names: string[], L: Labels = EN): Promise<void> {
  for (const name of names) await selectBox(page, name, L).uncheck();
}

/** The candidate's entry offers an enabled "Select" control. */
export async function expectSelectable(page: Page, fullName: string, L: Labels = EN): Promise<void> {
  await expect(entry(page, fullName).getByRole('checkbox', { name: L.Select, disabled: false })).toHaveCount(1);
}

/** The candidate's entry offers no enabled "Select" control (absent or disabled). */
export async function expectNotSelectable(page: Page, fullName: string, L: Labels = EN): Promise<void> {
  await expect(entry(page, fullName).getByRole('checkbox', { name: L.Select, disabled: false })).toHaveCount(0);
}

/**
 * Clicks a bulk action ("Mark as reserved" or "Mark as available") for the selected candidates,
 * answering an in-page confirmation named like the action if the app asks for one.
 */
export async function bulkAction(page: Page, name: 'Mark as reserved' | 'Mark as available', L: Labels = EN): Promise<void> {
  await clickConfirmed(page, L[name]);
}

/**
 * The bulk-action message: the number `count` next to the word "skipped", in either order
 * ("2 updated, 1 skipped", "Skipped: 1"). Match it with `page.getByText(...)`, not against the
 * body's text content, where the texts of neighbouring elements run together.
 */
export const skippedMessage = (count: number): RegExp => new RegExp(`(?<!\\d)${count}(?!\\d)\\D{0,20}\\bskipped\\b|\\bskipped\\b\\D{0,20}(?<!\\d)${count}(?!\\d)`, 'i');

/** The texts of the visible elements on the screen; take them before an action, for expectNewNumber. */
export async function screenTexts(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.body.querySelectorAll('*')]
      .filter((el) => el instanceof HTMLElement && el.checkVisibility())
      .map((el) => (el as HTMLElement).innerText.trim())
      .filter((text) => text !== ''),
  );
}

/**
 * A message that appeared after `before` (screenTexts) shows `count` as a standalone number, in
 * any wording or language: some visible element whose text is new holds the number, and none of its
 * child elements does (the smallest such element, so a row whose status changed does not count for
 * a number that was already in one of its cells). Choose counts that differ from every other number
 * on the screen (T03 AC4: the number skipped, research R8).
 */
export async function expectNewNumber(page: Page, before: readonly string[], count: number, message = `a new message shows the number ${count}`): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          ([seen, n]) => {
            const known = new Set(seen);
            const holds = (text: string): boolean => new RegExp(`(?<!\\d)${n}(?!\\d)`).test(text);
            return [...document.body.querySelectorAll('*')].some((el) => {
              if (!(el instanceof HTMLElement) || !el.checkVisibility()) return false;
              const text = el.innerText.trim();
              if (text === '' || known.has(text) || !holds(text)) return false;
              return ![...el.children].some((child) => child instanceof HTMLElement && holds(child.innerText));
            });
          },
          [before, count] as const,
        ),
      { message },
    )
    .toBe(true);
}

/** On a candidate's detail page: "Hire" (and an in-page confirmation named "Hire", if any), then the status reads "Hired". */
export async function hire(page: Page, L: Labels = EN): Promise<void> {
  await clickConfirmed(page, L.Hire, { done: statusText(page, L.Hired) });
  await expectStatus(page, L.Hired);
}

/** Types into "Search" (a search or text box named so, app.ts textBox) and applies it with Enter. */
export async function search(page: Page, text: string, L: Labels = EN): Promise<void> {
  const box = textBox(page, L.Search);
  await box.fill(text);
  await box.press('Enter');
}

export interface CandidateFilters {
  nationality?: string;
  minYears?: number;
  status?: CandidateStatus;
}

/**
 * Sets the given filters ("Nationality", minimum "Years of experience", "Status") and applies them.
 * The minimum may be labelled with more words around "Years of experience" ("Minimum years of
 * experience"); its label is matched as a part, ignoring case.
 */
export async function applyFilters(page: Page, f: CandidateFilters, L: Labels = EN): Promise<void> {
  // A filters panel that opens with a "Filters" control is opened first.
  const nationality = field(page, L.Nationality).first();
  await expect(nationality.or(action(page, L.Filters)).first()).toBeVisible();
  if (!(await nationality.isVisible())) await action(page, L.Filters).first().click();
  if (f.nationality !== undefined) await setField(page, page, L.Nationality, f.nationality);
  if (f.minYears !== undefined) await page.getByLabel(L['Years of experience']).first().fill(String(f.minYears));
  if (f.status) await choose(page, L.Status, L[f.status]);
  await action(page, L['Apply filters']).first().click();
}

export async function clearFilters(page: Page, L: Labels = EN): Promise<void> {
  await action(page, L['Clear filters']).first().click();
}

/** Chooses a language with its button or link, or in a select that lists it. */
export async function chooseLanguage(page: Page, language: Language): Promise<void> {
  const control = action(page, language);
  const option = page.getByRole('combobox').filter({ has: page.getByRole('option', { name: language, exact: true }) });
  await expect(control.or(option).first(), `the "${language}" choice is offered`).toBeVisible();
  if ((await control.count()) > 0) await control.first().click();
  else await option.first().selectOption({ label: language });
}

/**
 * Signs out, then signs in again in a new tab of the same browser, which is returned (the old tab
 * is closed). signIn() adds a dialog handler to its page, so a second sign-in on the same page
 * would answer a later confirmation dialog twice, and Playwright refuses the second answer.
 */
export async function signOutAndIn(page: Page, user: User): Promise<Page> {
  await signOut(page);
  const again = await page.context().newPage();
  await signIn(again, user);
  await page.close();
  return again;
}

/**
 * The screen's layout direction: the computed direction of its content (the main region, else the
 * first heading, else the body), however the app sets it (`dir` on html, body or a root element, or
 * CSS `direction`).
 */
export async function expectDirection(page: Page, dir: 'rtl' | 'ltr'): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.querySelector('main, [role="main"], h1') ?? document.body).direction), {
      message: `the screen is laid out ${dir}`,
    })
    .toBe(dir);
}

/** The English vocabulary, and its Arabic counterpart (the language names are left out). */
export const ENGLISH_WORDS: readonly string[] = WORDS;
export const ARABIC_WORDS: readonly string[] = Object.values(AR);

/** None of `words` is shown as a whole text or used as a control's label on the current screen. */
export async function expectNoneOf(page: Page, words: readonly string[]): Promise<void> {
  for (const word of words) {
    await expect(page.getByText(word, { exact: true }), `"${word}" is not shown`).toHaveCount(0);
    await expect(page.getByLabel(word, { exact: true }), `nothing is labelled "${word}"`).toHaveCount(0);
  }
}
