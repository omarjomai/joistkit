import type { ESLint, Linter } from 'eslint';

declare const plugin: ESLint.Plugin & { configs: Record<string, Linter.Config[]> };
export default plugin;
