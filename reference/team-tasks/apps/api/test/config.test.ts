// Spec 006 T022: the mail and public URL settings have no default; the app refuses to start
// without them, naming each missing one.
import { describe, expect, it } from 'vitest';
import { loadAppSettings, loadConfig } from '../src/config.js';

describe('app settings', () => {
  it('refuses to start without SMTP_URL or APP_URL, naming them', () => {
    expect(() => loadAppSettings({})).toThrow(/^SMTP_URL and APP_URL must be set/);
    expect(() => loadAppSettings({ SMTP_URL: 'smtp://mailpit:1025' })).toThrow(/^APP_URL must be set/);
    expect(() => loadAppSettings({ APP_URL: 'http://localhost:3000' })).toThrow(/^SMTP_URL must be set/);
  });

  it('refuses an APP_URL that is not http or https', () => {
    expect(() => loadAppSettings({ SMTP_URL: 'smtp://x:1025', APP_URL: 'localhost:3000' })).toThrow(/APP_URL must be an http or https URL/);
    expect(() => loadAppSettings({ SMTP_URL: 'smtp://x:1025', APP_URL: 'ftp://x' })).toThrow(/APP_URL must be an http or https URL/);
  });

  it('reads the settings, trims a trailing slash and has a local sender by default', () => {
    expect(loadAppSettings({ SMTP_URL: 'smtp://mailpit:1025', APP_URL: 'https://tasks.example.test/' })).toEqual({
      smtpUrl: 'smtp://mailpit:1025',
      mailFrom: 'Team tasks <no-reply@team-tasks.invalid>',
      appUrl: 'https://tasks.example.test',
    });
  });

  it('migrations need only the database settings', () => {
    expect(loadConfig({}).databaseUrl).toMatch(/^postgres:\/\/app:app@127\.0\.0\.1:/);
  });
});
