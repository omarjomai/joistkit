// The signed-in user, and guards for pages that need a session or a permission.
import { can, type Me, type Permission } from '@app/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { ApiError, client, unwrap } from './api/client';
import { NotFound } from './components/ui';

export const ME_KEY = ['me'] as const;

export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async (): Promise<Me | null> => {
      try {
        return unwrap(await client.GET('/api/auth/me'));
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}

/** Call after sign-up, sign-in or accepting an invitation. */
export function useSetMe(): (me: Me | null) => void {
  const queryClient = useQueryClient();
  return (me) => {
    queryClient.clear();
    queryClient.setQueryData(ME_KEY, me);
  };
}

export function useCan(): (permission: Permission) => boolean {
  const { data: me } = useMe();
  return (permission) => Boolean(me && can(me.role, permission));
}

export function RequireSession({ children }: { children: ReactNode }) {
  const { data: me, isPending } = useMe();
  if (isPending) return null;
  if (!me) return <Navigate to="/signin" replace />;
  return children;
}

/** Pages a role may not use look like pages that do not exist. */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const allowed = useCan()(permission);
  return allowed ? children : <NotFound />;
}
