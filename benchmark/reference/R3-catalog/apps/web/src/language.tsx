// The language of the screens: the signed-in user's saved choice, English when signed out.
import type { Language } from '@app/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { client, unwrap } from './api/client';
import { direction, translate, type MessageKey, type Params } from './i18n';
import { ME_KEY, useMe } from './session';

export function useLanguage(): Language {
  const { data: me } = useMe();
  return me?.user.language ?? 'en';
}

export type Translate = (key: MessageKey, params?: Params) => string;

export function useT(): Translate {
  const language = useLanguage();
  return (key, params) => translate(language, key, params);
}

/** Keeps the page's `lang` and `dir` (right-to-left for Arabic) in step with the language. */
export function DocumentLanguage() {
  const language = useLanguage();
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction[language];
    document.title = translate(language, 'appName');
  }, [language]);
  return null;
}

/** Saves a new language on the user; the screens switch once the server has it. */
export function useChangeLanguage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (language: Language) => unwrap(await client.PATCH('/api/auth/me', { body: { language } })),
    onSuccess: (me) => queryClient.setQueryData(ME_KEY, me),
  });
}
