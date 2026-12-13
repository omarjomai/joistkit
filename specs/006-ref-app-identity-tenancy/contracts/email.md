# Contract: invitation email (FR-010)

**Sent by** the job `invitations.send` (module `invitations`), enqueued by `invitations.create` in its
transaction (for a new invitation and for a resend), so no email is sent for a call that rolled back,
and a saved invitation always gets its job. The payload is `{ invitationId }` only.

**What the job does** (research R8): if the invitation is no longer pending, it ends without sending.
Otherwise it makes a new secret, stores its hash on the invitation, and calls
`notifications-email`'s `sendEmail({ to, template: 'invitation', language, values })`. The secret
exists only in that call and in the message; it is never in a job payload, an audit row or a log.

**Settings** (environment): `SMTP_URL` (for example `smtp://mailpit:1025`), `MAIL_FROM`, `APP_URL`.
The app refuses to start without `SMTP_URL` and `APP_URL`, naming the missing setting.

**Message**, in the inviter's stored language:
- Subject: Arabic or English text naming the organization.
- Body (plain text and simple HTML): the inviter's name, the organization, the role, the link
  `APP_URL/invitations/accept/<secret>`, and the expiry date.
- The secret appears only in the link. No other secret, and no password.
- Every value put into the HTML body (the inviter's name, the organization name) is HTML-escaped.

**Timeouts**: SMTP connection and socket timeouts of 10 seconds (under the queue's stale-lock time).

**Retries**: up to 5 attempts (004's job retry); a failed attempt rolls back the stored hash. After
the last, the job is `failed` and the invitation stays pending (the owner can send it again). If an
attempt fails after the message left (the commit fails after SMTP accepted it), the retry sends a
second message with a new link, and only the newest link works (spec Edge Cases).

**Development and CI**: Mailpit in the app's compose files (SMTP 1025, HTTP 8025). End-to-end tests
read the newest message for an address through Mailpit's HTTP API and follow the link. Nothing leaves
the machine.
