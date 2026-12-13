import type { ReactNode } from 'react';

export interface HeadingProps {
  level?: 1 | 2;
  children: ReactNode;
}

const SIZE = { 1: 'text-2xl', 2: 'text-xl' } as const;

export function Heading({ level = 1, children }: HeadingProps) {
  const Tag = level === 1 ? 'h1' : 'h2';
  return <Tag className={`${SIZE[level]} font-semibold text-text`}>{children}</Tag>;
}
