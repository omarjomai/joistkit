import type { ReactNode } from 'react';

export interface TextProps {
  tone?: 'default' | 'muted';
  children: ReactNode;
}

export function Text({ tone = 'default', children }: TextProps) {
  return <p className={tone === 'muted' ? 'text-sm text-muted' : 'text-base text-text'}>{children}</p>;
}
