import { CandidateInput, SignUpInput } from '@app/contracts';
import { describe, expect, it } from 'vitest';
import { issueMessage, languageNames, messages, translate, type MessageKey } from './i18n';

// The task's UI vocabulary, in contract order: each English label and its Arabic counterpart.
const VOCABULARY: [MessageKey, string, string][] = [
  ['candidates', 'Candidates', 'المرشحات'],
  ['addCandidate', 'Add candidate', 'إضافة مرشحة'],
  ['fullName', 'Full name', 'الاسم الكامل'],
  ['nationality', 'Nationality', 'الجنسية'],
  ['age', 'Age', 'العمر'],
  ['yearsOfExperience', 'Years of experience', 'سنوات الخبرة'],
  ['languages', 'Languages', 'اللغات'],
  ['monthlySalary', 'Monthly salary', 'الراتب الشهري'],
  ['status', 'Status', 'الحالة'],
  ['available', 'Available', 'متاحة'],
  ['reserved', 'Reserved', 'محجوزة'],
  ['hired', 'Hired', 'تم التوظيف'],
  ['save', 'Save', 'حفظ'],
  ['search', 'Search', 'بحث'],
  ['filters', 'Filters', 'تصفية'],
  ['applyFilters', 'Apply filters', 'تطبيق التصفية'],
  ['clearFilters', 'Clear filters', 'مسح التصفية'],
  ['select', 'Select', 'تحديد'],
  ['markAsReserved', 'Mark as reserved', 'تعيين كمحجوزة'],
  ['markAsAvailable', 'Mark as available', 'تعيين كمتاحة'],
  ['hire', 'Hire', 'توظيف'],
];

const placeholders = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();

describe('translations', () => {
  it('use the contract vocabulary in both languages', () => {
    for (const [key, english, arabic] of VOCABULARY) {
      expect(messages.en[key], key).toBe(english);
      expect(messages.ar[key], key).toBe(arabic);
    }
    expect(languageNames).toEqual({ en: 'English', ar: 'العربية' });
  });

  it('give every text in Arabic, with the same placeholders as in English', () => {
    const keys = Object.keys(messages.en) as MessageKey[];
    expect(Object.keys(messages.ar).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(messages.ar[key].trim(), key).not.toBe('');
      expect(messages.ar[key], key).not.toBe(messages.en[key]);
      expect(placeholders(messages.ar[key]), key).toEqual(placeholders(messages.en[key]));
    }
  });

  it('fill placeholders with numbers', () => {
    expect(translate('en', 'bulkResult', { updated: 2, skipped: 1 })).toBe('2 updated, 1 skipped');
    expect(translate('ar', 'bulkResult', { updated: 2, skipped: 1 })).toBe('تم تحديث 2، وتم تخطي 1');
  });
});

describe('validation messages', () => {
  const messagesFor = (language: 'en' | 'ar', input: unknown) => {
    const result = CandidateInput.safeParse(input);
    if (result.success) throw new Error('expected a validation error');
    return Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issueMessage(language, issue)]));
  };

  it('explain each problem in the screen language', () => {
    const input = { fullName: '', nationality: 'Kenyan', age: 30.5, yearsOfExperience: 60, languages: [], monthlySalary: undefined };
    expect(messagesFor('en', input)).toEqual({
      fullName: 'Required',
      age: 'Use a whole number',
      yearsOfExperience: 'Use 50 or less',
      languages: 'Required',
      monthlySalary: 'Required',
    });
    expect(messagesFor('ar', { ...input, age: 17 })).toMatchObject({ fullName: 'مطلوب', age: 'أدخل 18 أو أكثر' });
  });

  it('cover account forms', () => {
    const result = SignUpInput.safeParse({ name: 'Sara', email: 'not-an-email', password: 'short', organizationName: 'Agency' });
    expect(result.success).toBe(false);
    const texts = result.error!.issues.map((issue) => issueMessage('en', issue));
    expect(texts).toEqual(['Enter a valid email address', 'Use at least 8 characters']);
  });
});
