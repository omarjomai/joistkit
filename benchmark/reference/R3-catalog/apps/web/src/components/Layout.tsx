import { Language } from '@app/contracts';
import { useMutation } from '@tanstack/react-query';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { client } from '../api/client';
import { languageNames } from '../i18n';
import { useChangeLanguage, useLanguage, useT } from '../language';
import { useMe, useSetMe } from '../session';
import { ErrorText } from './ui';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm ${isActive ? 'bg-teal-50 font-medium text-teal-800' : 'text-slate-600 hover:bg-slate-100'}`;

/** "English" / "العربية": shown on every signed-in screen. A failed change says so next to it. */
function LanguageSwitch() {
  const t = useT();
  const current = useLanguage();
  const change = useChangeLanguage();
  return (
    <>
      <div role="group" aria-label={t('language')} className="flex overflow-hidden rounded-md border border-slate-300">
        {Language.options.map((language) => (
          <button
            key={language}
            type="button"
            lang={language}
            aria-pressed={language === current}
            disabled={change.isPending}
            className={`px-3 py-1.5 text-sm ${language === current ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
            onClick={() => language !== current && change.mutate(language)}
          >
            {languageNames[language]}
          </button>
        ))}
      </div>
      <ErrorText error={change.error} />
    </>
  );
}

export function Layout() {
  const { data: me } = useMe();
  const t = useT();
  const setMe = useSetMe();
  const navigate = useNavigate();
  const signOut = useMutation({
    mutationFn: () => client.POST('/api/auth/signout'),
    onSettled: () => {
      setMe(null);
      void navigate('/');
    },
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="font-semibold text-teal-800">{me?.organization.name}</span>
          <nav className="flex flex-wrap gap-1" aria-label={t('mainNavigation')}>
            <NavLink to="/candidates" className={linkClass}>
              {t('candidates')}
            </NavLink>
          </nav>
          <div className="ms-auto flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <LanguageSwitch />
            <span>{me?.user.name}</span>
            <button type="button" className="btn-secondary" onClick={() => signOut.mutate()}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
