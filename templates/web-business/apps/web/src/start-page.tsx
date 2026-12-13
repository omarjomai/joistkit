import { LanguageSwitch, StatusBadge, Text, type Status } from '@joistkit/ds-components';
import { SimplePage } from '@joistkit/ds-patterns';
import { useQuery } from '@tanstack/react-query';
import { APP_TITLE } from './app-title.js';
import { createApiClient } from './generated/api.js';
import { languageOptions, useLanguage } from './i18n.js';

// The API is reached only through the generated client (`pnpm gen:api` writes it from the
// operations; spec 004). 200 means healthy; a 503 "unavailable" error body or no answer means not.
async function isHealthy(): Promise<boolean> {
  const { data } = await createApiClient(window.location.origin).GET('/api/health');
  return data?.status === 'ok';
}

export function StartPage() {
  const { lang, setLang, t } = useLanguage();
  const health = useQuery({ queryKey: ['health'], queryFn: isHealthy, refetchInterval: 5000 });
  const state: Status = health.isPending ? 'loading' : health.data === true ? 'ok' : 'error';

  return (
    <SimplePage
      title={APP_TITLE}
      actions={<LanguageSwitch label={t.languageLabel} value={lang} options={languageOptions} onChange={setLang} />}
    >
      <Text tone="muted">{t.intro}</Text>
      <div>
        <StatusBadge state={state} label={t.status[state]} />
      </div>
    </SimplePage>
  );
}
