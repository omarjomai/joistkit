// The signed-in user, and the guard for pages that need a session.
import type { Me } from '@app/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { ApiError, client, unwrap } from './api/client';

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

/**
 * Call after sign-up, sign-in or sign-out: drops everything cached for the previous user. The
 * current-user entry itself is updated, not removed, so components that stay mounted (such as the
 * page language) follow the new user.
 */
export function useSetMe(): (me: Me | null) => void {
  const queryClient = useQueryClient();
  return (me) => {
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME_KEY[0] });
    queryClient.setQueryData(ME_KEY, me);
  };
}

export function RequireSession({ children }: { children: ReactNode }) {
  const { data: me, isPending } = useMe();
  if (isPending) return null;
  if (!me) return <Navigate to="/signin" replace />;
  return children;
}
