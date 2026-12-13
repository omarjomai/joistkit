// Spec 006 T034 (research R11, contracts/email.md): the invitation email in both languages, its
// link, HTML escaping, and the configuration.
import { describe, expect, it } from 'vitest';
import { configureEmail, sendEmail, type EmailMessage } from '../server/public.js';

const values = { inviterName: 'Rana <script>', organizationName: 'Blue & Desk', role: 'member' as const, expiresAt: new Date('2026-12-17T10:00:00Z'), linkPath: '/invitations/accept/SECRET-123' };

function capture(appUrl = 'https://tasks.example.test/') {
  const sent: EmailMessage[] = [];
  configureEmail({ from: 'Team tasks <no-reply@example.test>', appUrl, deliver: async (m) => void sent.push(m) });
  return sent;
}

describe('sendEmail', () => {
  it('sends the English invitation to the address, with the full link and the expiry date', async () => {
    const sent = capture();
    await sendEmail({ to: 'sam@example.test', template: 'invitation', language: 'en', values });
    expect(sent).toHaveLength(1);
    const m = sent[0] as EmailMessage;
    expect(m).toMatchObject({ from: 'Team tasks <no-reply@example.test>', to: 'sam@example.test', subject: 'Invitation to join Blue & Desk' });
    expect(m.text).toContain('Rana <script> invited you to join Blue & Desk as a member.');
    expect(m.text).toContain('https://tasks.example.test/invitations/accept/SECRET-123');
    expect(m.text).toContain('December 17, 2026');
    expect(m.html).toContain('href="https://tasks.example.test/invitations/accept/SECRET-123"');
  });

  it('escapes every value put into the HTML', async () => {
    const sent = capture();
    await sendEmail({ to: 'sam@example.test', template: 'invitation', language: 'en', values });
    const html = (sent[0] as EmailMessage).html;
    expect(html).toContain('Rana &lt;script&gt;');
    expect(html).toContain('Blue &amp; Desk');
    expect(html).not.toContain('<script>');
  });

  it('sends the Arabic invitation right to left, with the role in Arabic', async () => {
    const sent = capture();
    await sendEmail({ to: 'sam@example.test', template: 'invitation', language: 'ar', values: { ...values, role: 'owner' } });
    const m = sent[0] as EmailMessage;
    expect(m.subject).toBe('دعوة للانضمام إلى Blue & Desk');
    expect(m.text).toContain('بصفة مالك');
    expect(m.html).toContain('dir="rtl"');
    expect(m.text).toContain('https://tasks.example.test/invitations/accept/SECRET-123');
  });

  it('a failed delivery throws, so the job retries', async () => {
    configureEmail({ from: 'x@example.test', appUrl: 'http://app.test', deliver: async () => Promise.reject(new Error('SMTP down')) });
    await expect(sendEmail({ to: 'sam@example.test', template: 'invitation', language: 'en', values })).rejects.toThrow('SMTP down');
  });

  it('needs an SMTP URL or a deliver function', () => {
    expect(() => configureEmail({ from: 'x@example.test', appUrl: 'http://app.test' })).toThrow('give smtpUrl or deliver');
    expect(() => configureEmail({ from: 'x@example.test', appUrl: 'http://app.test', smtpUrl: 'smtp://127.0.0.1:2525' })).not.toThrow();
  });
});
