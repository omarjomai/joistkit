// The web app's page list (spec 004b FR-014): every page and slot fill, from the modules' web/
// folders. A listed page is served at its path. Keep the lists written in place, so a duplicate
// literal path fails `pnpm typecheck`.
import type { SlotFill } from '@joistkit/web-primitives';

export const pages = [] as const;
export const slots: readonly SlotFill[] = [];
