import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Workspace roots and path confinement (specs/015-mcp-server/data-model.md, "Workspace root and
// path argument"; spec FR-011, FR-014). Every path argument must resolve, after following links,
// inside one root; nothing is read and no process starts for a path outside.

const foldCase = process.platform === 'win32' || process.platform === 'darwin';
const key = (p: string) => (foldCase ? p.toLowerCase() : p);

/** The real path of `p`; for a path that does not exist yet, the real path of its nearest existing
 *  parent joined with the rest, so a link anywhere above it is followed. */
export function realPath(p: string): string {
  const absolute = path.resolve(p);
  const rest: string[] = [];
  for (let current = absolute; ; current = path.dirname(current)) {
    try {
      return path.join(realpathSync.native(current), ...rest.reverse());
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT' || path.dirname(current) === current) throw err;
      rest.push(path.basename(current));
    }
  }
}

function inside(root: string, target: string): boolean {
  const r = key(root);
  const t = key(target);
  return t === r || t.startsWith(r.endsWith(path.sep) ? r : r + path.sep);
}

/** The real path of `arg` (relative to the first root; the first root itself when absent), or
 *  undefined when it is outside every root. */
export function resolveInside(roots: readonly string[], arg: string | undefined): string | undefined {
  const first = roots[0];
  if (first === undefined) return undefined;
  let target: string;
  try {
    target = realPath(path.resolve(first, arg ?? '.'));
  } catch {
    return undefined;
  }
  return roots.some((root) => inside(root, target)) ? target : undefined;
}

/** The `file:` URIs of a `roots/list` answer, as real paths; anything else is ignored. */
export function rootsFromUris(uris: readonly unknown[]): string[] {
  const roots: string[] = [];
  for (const uri of uris) {
    if (typeof uri !== 'string' || !uri.startsWith('file:')) continue;
    try {
      roots.push(realPath(fileURLToPath(uri)));
    } catch {
      // A root that cannot be read cannot hold anything either.
    }
  }
  return roots;
}
