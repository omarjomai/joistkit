// Screen texts in English and Arabic. The candidate vocabulary is fixed by the task contract; the
// account labels (Sign up, Sign in, Sign out, Not found, ...) stay in English in both languages.
import type { Language } from '@app/contracts';
import type { z } from 'zod';

const en = {
  candidates: 'Candidates',
  addCandidate: 'Add candidate',
  fullName: 'Full name',
  nationality: 'Nationality',
  age: 'Age',
  yearsOfExperience: 'Years of experience',
  languages: 'Languages',
  monthlySalary: 'Monthly salary',
  status: 'Status',
  available: 'Available',
  reserved: 'Reserved',
  hired: 'Hired',
  save: 'Save',
  search: 'Search',
  filters: 'Filters',
  applyFilters: 'Apply filters',
  clearFilters: 'Clear filters',
  select: 'Select',
  markAsReserved: 'Mark as reserved',
  markAsAvailable: 'Mark as available',
  hire: 'Hire',

  appName: 'Candidate catalog',
  mainNavigation: 'Main',
  language: 'Language',
  cancel: 'Cancel',
  backToCandidates: 'Back to candidates',
  anyStatus: 'Any status',
  minExperienceHint: 'At least this many years',
  languagesHint: 'Separate languages with commas',
  selectionColumn: 'Selection',
  selectedCount: '{count} selected',
  bulkResult: '{updated} updated, {skipped} skipped',
  noCandidates: 'No candidates yet.',
  noMatches: 'No candidate matches the search and filters.',
  notFoundText: 'This page does not exist, or you do not have access to it.',

  required: 'Required',
  minLength: 'Use at least {min} characters',
  maxLength: 'Use at most {max} characters',
  maxItems: 'Use at most {max} entries',
  minValue: 'Use {min} or more',
  maxValue: 'Use {max} or less',
  wholeNumber: 'Use a whole number',
  invalidEmail: 'Enter a valid email address',
  invalidValue: 'Check this value',
  errorGeneric: 'Something went wrong. Try again.',
};

export type MessageKey = keyof typeof en;

const ar: Record<MessageKey, string> = {
  candidates: 'المرشحات',
  addCandidate: 'إضافة مرشحة',
  fullName: 'الاسم الكامل',
  nationality: 'الجنسية',
  age: 'العمر',
  yearsOfExperience: 'سنوات الخبرة',
  languages: 'اللغات',
  monthlySalary: 'الراتب الشهري',
  status: 'الحالة',
  available: 'متاحة',
  reserved: 'محجوزة',
  hired: 'تم التوظيف',
  save: 'حفظ',
  search: 'بحث',
  filters: 'تصفية',
  applyFilters: 'تطبيق التصفية',
  clearFilters: 'مسح التصفية',
  select: 'تحديد',
  markAsReserved: 'تعيين كمحجوزة',
  markAsAvailable: 'تعيين كمتاحة',
  hire: 'توظيف',

  appName: 'كتالوج المرشحات',
  mainNavigation: 'القائمة الرئيسية',
  language: 'اللغة',
  cancel: 'إلغاء',
  backToCandidates: 'العودة إلى المرشحات',
  anyStatus: 'كل الحالات',
  minExperienceHint: 'الحد الأدنى لعدد السنوات',
  languagesHint: 'افصل بين اللغات بفواصل',
  selectionColumn: 'التحديد',
  selectedCount: 'المحدد: {count}',
  bulkResult: 'تم تحديث {updated}، وتم تخطي {skipped}',
  noCandidates: 'لا توجد مرشحات بعد.',
  noMatches: 'لا توجد مرشحات مطابقة للبحث والتصفية.',
  notFoundText: 'هذه الصفحة غير موجودة، أو لا يمكنك الوصول إليها.',

  required: 'مطلوب',
  minLength: 'استخدم {min} أحرف على الأقل',
  maxLength: 'استخدم {max} حرفًا على الأكثر',
  maxItems: 'استخدم {max} عناصر على الأكثر',
  minValue: 'أدخل {min} أو أكثر',
  maxValue: 'أدخل {max} أو أقل',
  wholeNumber: 'أدخل عددًا صحيحًا',
  invalidEmail: 'أدخل بريدًا إلكترونيًا صالحًا',
  invalidValue: 'تحقق من هذه القيمة',
  errorGeneric: 'حدث خطأ. حاول مرة أخرى.',
};

export const messages: Record<Language, Record<MessageKey, string>> = { en, ar };

/** Names of the languages, each written in itself, as the language switch shows them. */
export const languageNames: Record<Language, string> = { en: 'English', ar: 'العربية' };

export const direction: Record<Language, 'ltr' | 'rtl'> = { en: 'ltr', ar: 'rtl' };

export type Params = Record<string, string | number>;

/** The text for `key`, with `{name}` placeholders filled from `params`. */
export function translate(language: Language, key: MessageKey, params: Params = {}): string {
  return messages[language][key].replace(/\{(\w+)\}/g, (placeholder, name: string) => String(params[name] ?? placeholder));
}

/** A validation problem from a shared Zod schema, in the screen's language. */
export function issueMessage(language: Language, issue: z.core.$ZodIssue): string {
  const t = (key: MessageKey, params?: Params) => translate(language, key, params);
  switch (issue.code) {
    case 'too_small': {
      const min = Number(issue.minimum);
      if (issue.origin === 'string' || issue.origin === 'array') return min <= 1 ? t('required') : t('minLength', { min });
      return t('minValue', { min });
    }
    case 'too_big': {
      const max = Number(issue.maximum);
      if (issue.origin === 'string') return t('maxLength', { max });
      if (issue.origin === 'array') return t('maxItems', { max });
      return t('maxValue', { max });
    }
    case 'invalid_type':
      return issue.expected === 'int' ? t('wholeNumber') : t('required');
    case 'invalid_format':
      return t('invalidEmail');
    default:
      return t('invalidValue');
  }
}
