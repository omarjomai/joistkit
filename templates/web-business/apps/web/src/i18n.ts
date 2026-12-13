import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from 'react';

// Two static dictionaries (research R9): English and Arabic. Arabic pages run right to left.
export type Lang = 'en' | 'ar';

const dictionaries = {
  en: {
    dir: 'ltr',
    languageLabel: 'Language',
    intro: 'This app shell is running. The status below shows whether its API can reach the database.',
    status: { loading: 'Checking the API…', ok: 'API healthy', error: 'API unavailable' },
  },
  ar: {
    dir: 'rtl',
    languageLabel: 'اللغة',
    intro: 'هيكل التطبيق يعمل. توضح الحالة أدناه ما إذا كانت الواجهة البرمجية تصل إلى قاعدة البيانات.',
    status: { loading: 'جارٍ التحقق من الواجهة البرمجية…', ok: 'الواجهة البرمجية تعمل', error: 'الواجهة البرمجية غير متاحة' },
  },
} as const;

export const languageOptions = [
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'العربية' },
];

const STORAGE_KEY = 'lang';

function initialLang(): Lang {
  const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY);
  return saved === 'ar' ? 'ar' : 'en';
}

const normalize = (value: string): Lang => (value === 'ar' ? 'ar' : 'en');

const LanguageContext = createContext<{ lang: Lang; setLang: (value: string) => void } | null>(null);

/** One language for the whole app: the start page and the pages (spec 004b) share it. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  return createElement(LanguageContext.Provider, { value: { lang, setLang: (value: string) => setLang(normalize(value)) } }, children);
}

/**
 * Current language, kept in localStorage and applied to <html lang dir>. Inside LanguageProvider it
 * is the app's shared language; without one (a page rendered alone, as in tests) it is local.
 */
export function useLanguage() {
  const shared = useContext(LanguageContext);
  const [own, setOwn] = useState<Lang>(initialLang);
  const lang = shared?.lang ?? own;
  const t = dictionaries[lang];
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = t.dir;
    localStorage.setItem(STORAGE_KEY, lang);
  }, [lang, t.dir]);
  return { lang, setLang: shared?.setLang ?? ((value: string) => setOwn(normalize(value))), t };
}
