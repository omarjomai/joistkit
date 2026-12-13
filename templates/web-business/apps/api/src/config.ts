// Configuration comes from environment variables with documented local defaults (FR-016). There
// are no secrets here: the default database URL is the local development database started by
// `pnpm db:up`, which listens on 127.0.0.1 only.
export interface Config {
  port: number;
  databaseUrl: string;
  webDist: string | undefined;
}

export const DEFAULT_DATABASE_URL = `postgres://app:app@127.0.0.1:${process.env.DEV_DB_PORT ?? '55432'}/app`;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.APP_PORT ?? '3000');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`APP_PORT must be a port number (1–65535); got "${env.APP_PORT}".`);
  }
  return { port, databaseUrl: env.DATABASE_URL ?? DEFAULT_DATABASE_URL, webDist: env.WEB_DIST };
}

/** The database URL without its password, for error messages. */
export function redact(url: string): string {
  try {
    const u = new URL(url);
    if (u.password) u.password = '***';
    return u.toString();
  } catch {
    return '(unparseable DATABASE_URL)';
  }
}
