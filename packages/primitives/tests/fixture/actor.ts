// Test-only actor resolver: the caller is described by the `x-test-actor` header (JSON). Real
// sign-in is spec 006; nothing like this ships in apps.
import type { Request } from 'express';
import { anonymousActor, testActor, type Actor } from '../../src/actor.js';

export function headerActor(req: Request): Actor {
  const raw = req.header('x-test-actor');
  if (!raw) return anonymousActor;
  const a = JSON.parse(raw) as { userId?: string | null; organizationId?: string | null; permissions?: string[] };
  return testActor(a);
}
