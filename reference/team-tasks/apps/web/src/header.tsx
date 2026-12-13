// The header, the sign-in guard and `/` (spec 006 research R10, contracts/screens.md): app wiring,
// not a module, because it calls the API (a web module cannot). The guard is a convenience: the
// server's 401 is the boundary.
import { Button, LanguageSwitch } from '@joistkit/ds-components';
import { PageState, SimplePage } from '@joistkit/ds-patterns';
import type { WebApp } from '@joistkit/web-primitives';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, matchPath, Navigate, Outlet, useLocation, useNavigate, type RouteObject } from 'react-router';
import { api } from './api.js';
import { APP_TITLE } from './app-title.js';
import { isAcceptPath, nextPath, signInPath } from './auth/web/public.js';
import { languageOptions, useLanguage } from './i18n.js';
import { publicPaths } from './pages.js';

/**
 * Drops the pages' cached data (their query keys start with the operation's path), so one person's
 * or one organization's records never show on the next page of another (spec 006 review F2).
 */
export function forgetPages(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/api/') });
}

/** The app's routes: every page inside the layout (header and guard), and `/`. */
export function appRoutes(web: WebApp): RouteObject[] {
  return [{ element: <Layout />, children: [{ path: '/', element: <Home /> }, ...web.routes] }];
}

/**
 * The signed-in person (null when signed out) and their organizations (null when signed out).
 * One query per page view, kept no longer than the page, so a sign-in, a sign-out or a switch is
 * seen on the next page.
 */
function useSession() {
  const { pathname } = useLocation();
  const me = useQuery({
    queryKey: ['auth.me', pathname],
    gcTime: 0,
    queryFn: async () => {
      const r = await api.GET('/api/auth/me');
      if (r.data === undefined) throw new Error('auth.me failed');
      return r.data.user;
    },
  });
  const mine = useQuery({
    queryKey: ['members-roles.mine', pathname],
    gcTime: 0,
    enabled: me.data !== undefined && me.data !== null,
    queryFn: async () => {
      const r = await api.GET('/api/members-roles/mine');
      if (r.response.status === 401) return null;
      if (r.data === undefined) throw new Error('members-roles.mine failed');
      return r.data;
    },
  });
  return { me, mine };
}

const AUTH_PAGES = ['/sign-in', '/sign-up', '/sign-up/invited'];

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { lang, setLang, t } = useLanguage();
  const { me, mine } = useSession();
  const [switchFailed, setSwitchFailed] = useState(false);
  const here = location.pathname + location.search;
  const isPublic = publicPaths.some((p) => matchPath(p, location.pathname) !== null);
  const user = me.data;
  const signedOut = user === null || mine.data === null;

  // Signed in, the page language is the person's stored one.
  useEffect(() => {
    if (user && user.language !== lang) setLang(user.language);
  }, [user, lang, setLang]);

  // The guard: a signed-in page opened signed out goes to sign-in, which returns here.
  useEffect(() => {
    if (!isPublic && signedOut) {
      forgetPages(queryClient);
      void navigate(signInPath(here), { replace: true });
    }
  }, [isPublic, signedOut, here, navigate, queryClient]);

  // Opening one of the person's organizations that they do not act in switches to it first.
  const opened = matchPath('/organizations/:id', location.pathname)?.params.id;
  const mustSwitch = opened !== undefined && mine.data != null && mine.data.activeOrganizationId !== opened && mine.data.organizations.some((o) => o.id === opened);
  useEffect(() => {
    if (!mustSwitch || opened === undefined) return;
    setSwitchFailed(false);
    void api.POST('/api/auth/switch-organization', { body: { organizationId: opened } }).then(async (r) => {
      if (r.response.ok) {
        forgetPages(queryClient);
        await queryClient.invalidateQueries({ queryKey: ['members-roles.mine'] });
      }
      else setSwitchFailed(true);
    });
  }, [mustSwitch, opened, queryClient]);

  const signOut = async () => {
    await api.POST('/api/auth/sign-out', { body: {} });
    queryClient.clear();
    void navigate('/sign-in');
  };

  const onAuthPage = AUTH_PAGES.includes(location.pathname);
  const next = onAuthPage ? nextPath(location.search) : here;
  const active = mine.data?.organizations.find((o) => o.id === mine.data?.activeOrganizationId);
  const may = (permission: string) => mine.data?.permissions.includes(permission) === true;
  const retry = { label: t.retry, onRetry: () => void queryClient.invalidateQueries() };

  let body = <Outlet />;
  if (me.isError || mine.isError || switchFailed) body = <PageState state="error" message={t.error} retry={retry} />;
  else if (user === undefined) body = <PageState state="loading" message={t.loading} />;
  else if (!isPublic && signedOut) body = <></>;
  else if (!isPublic && (mine.data === undefined || mustSwitch)) body = <PageState state="loading" message={t.loading} />;

  return (
    <>
      <header className="border-b border-border bg-surface px-6 py-3 font-sans text-text">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4">
          <Link to="/" className="text-lg font-semibold text-text">
            {APP_TITLE}
          </Link>
          {user ? (
            <div className="flex flex-wrap items-center gap-3">
              {active === undefined ? null : (
                <span className="text-sm text-muted">
                  {t.organizationLabel}: <span className="font-medium text-text">{active.name}</span>
                </span>
              )}
              {/* The organization's pages the person may open (their role's permissions). */}
              <nav aria-label={t.pagesLabel} className="flex flex-wrap items-center gap-3">
                {may('members-roles.view') ? (
                  <Link to="/members" className="text-sm font-medium text-primary">
                    {t.members}
                  </Link>
                ) : null}
                {may('invitations.manage') ? (
                  <Link to="/invitations" className="text-sm font-medium text-primary">
                    {t.invitations}
                  </Link>
                ) : null}
              </nav>
              <Button onClick={() => void signOut()}>{t.signOut}</Button>
            </div>
          ) : (
            <nav className="flex flex-wrap items-center gap-3">
              <LanguageSwitch label={t.languageLabel} value={lang} options={languageOptions} onChange={setLang} />
              <Link to={signInPath(next)} className="text-sm font-medium text-primary">
                {t.signIn}
              </Link>
              <Link to={isAcceptPath(next) ? `/sign-up/invited?next=${encodeURIComponent(next)}` : '/sign-up'} className="text-sm font-medium text-primary">
                {t.signUp}
              </Link>
            </nav>
          )}
        </div>
      </header>
      {body}
    </>
  );
}

/** `/`: the organization the person acts in, or "You belong to no organization yet." */
export function Home() {
  const { mine } = useSession();
  const { t } = useLanguage();
  if (!mine.data) return null;
  if (mine.data.activeOrganizationId !== null) return <Navigate to={`/organizations/${mine.data.activeOrganizationId}`} replace />;
  return (
    <SimplePage title={APP_TITLE}>
      <PageState state="empty" message={t.noOrganization} />
    </SimplePage>
  );
}
