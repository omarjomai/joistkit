// Runtime settings, read once from the environment.
export interface Config {
  port: number;
  databaseUrl: string;
  appBaseUrl: string;
  smtpHost: string;
  smtpPort: number;
  mailFrom: string;
}

export const CONFIG = Symbol('CONFIG');

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  return {
    port: Number(env.PORT ?? 3000),
    databaseUrl,
    appBaseUrl: (env.APP_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
    smtpHost: env.SMTP_HOST ?? 'localhost',
    smtpPort: Number(env.SMTP_PORT ?? 1025),
    mailFrom: env.MAIL_FROM ?? 'Association back office <no-reply@association.test>',
  };
}
