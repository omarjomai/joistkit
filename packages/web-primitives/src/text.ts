// Texts in both languages (spec 004b FR-007): every title, label and message of a page is a Text,
// and leaving out a language is a type error (misuse case g).
export type Language = 'en' | 'ar';

export interface Text {
  readonly en: string;
  readonly ar: string;
}

export const pick = (text: Text, lang: Language): string => text[lang];
