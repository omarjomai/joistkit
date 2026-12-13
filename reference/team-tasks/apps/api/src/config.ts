// Configuration comes from environment variables with documented local defaults (FR-016). There
// are no secrets here: the default database URL is the local development database started by
// `pnpm db:up`, which listens on 127.0.0.1 only. The mail and public URL settings (spec 006) have no
// default: a deployment must name them, and the app refuses to start without SMTP_URL or APP_URL.
export interface Config {
  port: number;
  databaseUrl: string;
  webDist: string | undefined;
}

/** The settings the running app needs beyond the database (spec 006). */
export interface AppSettings {
  /** The SMTP server for outgoing email, for example smtp://mailpit:1025. */
  smtpUrl: string;
  /** The sender of outgoing email. */
  mailFrom: string;
  /** The app's public URL: the origin of its pages, the cookie's Secure flag, and links in emails. */
  appUrl: string;
}

export const DEFAULT_DATABASE_URL = `postgres://app:app@127.0.0.1:${process.env.DEV_DB_PORT ?? '55432'}/app`;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.APP_PORT ?? '3000');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`APP_PORT must be a port number (1–65535); got "${env.APP_PORT}".`);
  }
  return { port, databaseUrl: env.DATABASE_URL ?? DEFAULT_DATABASE_URL, webDist: env.WEB_DIST };
}

/** Refuses to start without SMTP_URL or APP_URL, naming the missing setting. */
export function loadAppSettings(env: NodeJS.ProcessEnv = process.env): AppSettings {
  const missing = ['SMTP_URL', 'APP_URL'].filter((name) => !env[name]);
  if (missing.length > 0) throw new Error(`${missing.join(' and ')} must be set (the SMTP server for email, and the app's public URL, for example http://localhost:3000).`);
  const appUrl = (env.APP_URL as string).replace(/\/+$/, '');
  let protocol = '';
  try {
    protocol = new URL(appUrl).protocol;
  } catch {
    // reported below
  }
  if (protocol !== 'http:' && protocol !== 'https:') throw new Error(`APP_URL must be an http or https URL; got "${env.APP_URL}".`);
  return { smtpUrl: env.SMTP_URL as string, mailFrom: env.MAIL_FROM ?? 'Team tasks <no-reply@team-tasks.invalid>', appUrl };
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
