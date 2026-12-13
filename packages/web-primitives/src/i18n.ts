// The built-in texts of the page states and controls, in both languages (spec 004b FR-008).
import type { Text } from './text.js';

export const builtIn = {
  loading: { en: 'Loading…', ar: 'جارٍ التحميل…' },
  error: { en: 'Something went wrong. The data could not be loaded or saved.', ar: 'حدث خطأ. تعذّر تحميل البيانات أو حفظها.' },
  retry: { en: 'Try again', ar: 'إعادة المحاولة' },
  noPermission: { en: 'You do not have permission to see this.', ar: 'ليست لديك صلاحية لعرض هذه الصفحة.' },
  actionForbidden: { en: 'You do not have permission to do this.', ar: 'ليست لديك صلاحية للقيام بهذا الإجراء.' },
  previous: { en: 'Previous', ar: 'السابق' },
  noMore: { en: 'There are no more rows.', ar: 'لا توجد صفوف أخرى.' },
  openRow: { en: 'Open row', ar: 'فتح الصف' },
  next: { en: 'Next', ar: 'التالي' },
  confirm: { en: 'Confirm', ar: 'تأكيد' },
  cancel: { en: 'Cancel', ar: 'إلغاء' },
} as const satisfies Record<string, Text>;
