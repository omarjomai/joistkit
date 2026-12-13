import type { ReactNode } from 'react';

export interface SimplePageProps {
  title: string;
  /** Shown at the end of the header row (the start side in RTL is handled by logical layout). */
  actions?: ReactNode;
  children: ReactNode;
}

/** One-column page: a header with the title and optional actions, then the body. */
export function SimplePage({ title, actions, children }: SimplePageProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 bg-surface px-6 py-8 font-sans text-text">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <h1 className="text-2xl font-semibold text-text">{title}</h1>
        {actions === undefined ? null : <div className="flex items-center gap-2">{actions}</div>}
      </header>
      <div className="flex flex-col gap-4 text-start">{children}</div>
    </main>
  );
}
