import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';

/** Exit codes from contracts/bench-cli.md. */
export const EXIT = { ok: 0, failed: 1, usage: 2, protocol: 3 } as const;

export class BenchError extends Error {
  readonly exitCode: number;
  constructor(message: string, exitCode: number = EXIT.protocol) {
    super(message);
    this.exitCode = exitCode;
  }
}

export function readJson<S extends z.ZodType>(file: string, schema: S): z.infer<S> {
  if (!existsSync(file)) throw new BenchError(`Missing file: ${file}`);
  return schema.parse(JSON.parse(readFileSync(file, 'utf8')));
}

/** Stable, pretty JSON so recomputed records are byte-identical (SC-003). */
export function writeJson(file: string, value: unknown): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

export const nowIso = (): string => new Date().toISOString();
