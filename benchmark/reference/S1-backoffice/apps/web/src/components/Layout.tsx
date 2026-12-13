import { useMutation } from '@tanstack/react-query';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { client } from '../api/client';
import { useCan, useMe, useSetMe } from '../session';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm ${isActive ? 'bg-teal-50 font-medium text-teal-800' : 'text-slate-600 hover:bg-slate-100'}`;

export function Layout() {
  const { data: me } = useMe();
  const can = useCan();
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
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="font-semibold text-teal-800">{me?.organization.name}</span>
          <nav className="flex flex-wrap gap-1" aria-label="Main">
            <NavLink to="/volunteers" className={linkClass}>
              Volunteers
            </NavLink>
            <NavLink to="/activities" className={linkClass}>
              Activities
            </NavLink>
            <NavLink to="/members" className={linkClass}>
              Members
            </NavLink>
            {can('activityLog.read') && (
              <NavLink to="/activity" className={linkClass}>
                Activity
              </NavLink>
            )}
          </nav>
          <div className="ms-auto flex items-center gap-3 text-sm text-slate-600">
            <span>{me?.user.name}</span>
            <button type="button" className="btn-secondary" onClick={() => signOut.mutate()}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
