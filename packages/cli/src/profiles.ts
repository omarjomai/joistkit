import { fileURLToPath } from 'node:url';

// The supported profiles: a fixed list, not configuration (constitution VIII). v1 has one.
const TEMPLATES: Record<string, string> = {
  'web-business': fileURLToPath(new URL('../../../templates/web-business/', import.meta.url)),
};

export const PROFILE_IDS = Object.keys(TEMPLATES);

export function templateDirFor(profile: string): string | undefined {
  return Object.hasOwn(TEMPLATES, profile) ? TEMPLATES[profile] : undefined;
}
