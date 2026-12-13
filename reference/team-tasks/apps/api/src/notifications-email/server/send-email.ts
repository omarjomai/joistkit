// Sending email (spec 006 research R11, contracts/email.md). Nothing is sent by this module on its
// own: the invitations' job calls sendEmail. main.ts configures it once from SMTP_URL, MAIL_FROM and
// APP_URL; a test configures `deliver` instead, to capture messages or fail on purpose. (A module's
// configuration cannot be read at run time, so the settings are kept here.)
import nodemailer from 'nodemailer';
import { invitation, type InvitationValues } from './templates/invitation.js';

export interface EmailMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailSettings {
  /** The sender, for example `Team tasks <no-reply@example.com>`. */
  from: string;
  /** The app's public URL; links in emails start with it. */
  appUrl: string;
  /** The SMTP server, for example smtp://mailpit:1025. */
  smtpUrl?: string;
  /** Instead of SMTP: hands each message over (tests). */
  deliver?: (message: EmailMessage) => Promise<void>;
}

/** The templates and the values each one takes; a link is given as a path of the app. */
export interface Templates {
  invitation: Omit<InvitationValues, 'link'> & { linkPath: string };
}

/** Connection and socket timeouts, well under the job queue's stale-lock time (research R11). */
const TIMEOUT_MS = 10_000;

let current: { settings: EmailSettings; deliver: (message: EmailMessage) => Promise<void> } | undefined;

export function configureEmail(settings: EmailSettings): void {
  let deliver = settings.deliver;
  if (deliver === undefined) {
    if (settings.smtpUrl === undefined) throw new Error('configureEmail: give smtpUrl or deliver');
    const transport = nodemailer.createTransport({ url: settings.smtpUrl, connectionTimeout: TIMEOUT_MS, greetingTimeout: TIMEOUT_MS, socketTimeout: TIMEOUT_MS });
    deliver = async (message) => {
      await transport.sendMail(message);
    };
  }
  current = { settings: { ...settings, appUrl: settings.appUrl.replace(/\/+$/, '') }, deliver };
}

/** Renders one template in the language and sends it. Throws when the message was not accepted. */
export async function sendEmail<T extends keyof Templates>(options: { to: string; template: T; language: 'ar' | 'en'; values: Templates[T] }): Promise<void> {
  if (current === undefined) throw new Error('sendEmail: email is not configured (configureEmail in main.ts)');
  const { linkPath, ...values } = options.values;
  const rendered = invitation(options.language, { ...values, link: `${current.settings.appUrl}${linkPath}` });
  await current.deliver({ from: current.settings.from, to: options.to, ...rendered });
}
