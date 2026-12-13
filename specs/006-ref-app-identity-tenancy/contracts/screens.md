# Contract: pages of 006 (FR-018 to FR-020)

All pages exist in Arabic (right to left) and English; the language comes from the signed-in
person's stored language, or the language switch when signed out. Every page text, refusal text and
fixed-value text has both languages in the app's text files (package change 9). All pages are 004b
page primitives; the header is app wiring with design-system components (research R10).

## Pages and their states

004b's form pages load nothing before submit, so loading and empty cannot occur on them. A 403 can
reach any page that calls a non-public operation: the router's Origin check refuses a cross-site
request with `forbidden`, and a tenant operation called by a person who acts in no organization is
`forbidden` too.

| Path | Page | Sign-in | Built with | States that can occur | Not applicable, and why |
| --- | --- | --- | --- | --- | --- |
| `/sign-up` | Sign up with an organization | no | form page `auth.sign-up` (password control, `newPassword`) | error | loading, empty (a form); no-permission (public operation, never `forbidden`) |
| `/sign-up/invited` | Sign up from an invitation (no organization name) | no | form page `auth.sign-up` (password control, `newPassword`) | error | loading, empty (a form); no-permission (public operation) |
| `/sign-in` | Sign in (`?next=`) | no | form page `auth.sign-in` (password control) | error (a refused sign-in is the page's text at form level) | loading, empty (a form); no-permission (public operation) |
| `/invitations/accept/:id` | Accept invitation: who invites, to what, with which role, the state, whether the signed-in person has the invited email; action accept, then the organization | no (accept needs it) | detail page `invitations.preview`, action `invitations.accept` with `then` | loading, error, empty (unknown secret), no-permission (accept refused as cross-site) | |
| `/organizations/:id` | Organization start page; action leave | yes | detail page `organizations.get`, action `members-roles.leave` | loading, error, empty (not the organization the person acts in), no-permission (leave refused as cross-site or with no organization) | |
| `/members` | Members | yes | list page `members-roles.list` (role values), row → `/members/:id` | loading, empty, error, no-permission | |
| `/members/:id` | Member; action remove | yes | detail page `members-roles.get` (role values), action `members-roles.remove` | loading, error, empty (not in this organization), no-permission (actions, for a member) | |
| `/invitations` | Invitations; page action invite | yes | list page `invitations.list` (role and status values), row → `/invitations/:id` | loading, empty, error, no-permission | |
| `/invitations/:id` | Invitation; actions revoke, send again | yes | detail page `invitations.get` (role and status values), actions `invitations.revoke`, `invitations.create` (same email and role) | loading, error, empty (not in this organization), no-permission | |
| `/invitations/new` | Invite: email, role | yes | form page `invitations.create` | error, no-permission | loading, empty (a form) |

## Header (`apps/web/src/header.tsx`, app wiring)

- Signed in: organization name (from `members-roles.mine`), links to the pages the person's role may
  open (Members with `members-roles.view`, Invitations with `invitations.manage`), and sign-out; no
  organization switcher
  (cut at the size checkpoint, T041, 2026-12-10). The language is
  the person's stored one (changing it is out of scope).
- Signed out: language switch, sign-in and sign-up links that keep `next`; the sign-up link goes to
  `/sign-up/invited` when `next` is an accept page.
- `/` sends the person to `/organizations/<active organization id>`, or shows "You belong to no
  organization yet."
- On `/organizations/<id>` of an organization the person belongs to but does not act in, it calls
  `auth.switch-organization` first, then shows the page (the accept page's `then` lands there).

## Guard

- Signed-in pages are wrapped by the header, which loads `members-roles.mine`; a 401 there, or on a
  page's load or action (package change 6), sends the person to `/sign-in?next=<current path>`, and
  sign-in returns them there. This covers form pages, which make no request on open. The guard is a
  convenience; the server's 401 is the boundary.
- `next` must start with `/` and not `//`; anything else returns to `/` (`nextPath()` in
  `auth/web/next-path.ts`).
- A form's `then` and the accept action's `input` read the page's own location through `nextPath()`
  and `secretFromPath()` (`invitations/web/secret.ts`), because 004b passes them only the output or
  the record (research R10).
- The server sends `Referrer-Policy: same-origin` with every page and file of the web app (research R8;
  the API's JSON answers open nothing, and rule 5 keeps `main.ts` from reaching the router's own
  responses).

## Refusal and value texts (package change 9)

| Page | Code | Text (English; Arabic in the text files) |
| --- | --- | --- |
| Sign in | `unauthenticated` | The email or password is wrong. |
| Sign up (both) | `conflict` | An account with this email already exists. |
| Invite, invitation (send again) | `conflict` | This person is already a member, or was just invited. |
| Invitation (revoke) | `conflict` | This invitation is no longer pending. |
| Member (remove), organization (leave) | `conflict` | An organization must keep at least one owner. |
| Accept | `conflict` | This invitation can no longer be accepted. (the page also shows preview's state) |
| Member, invitation | `not_found` | Not found in this organization. |

Fixed values: role `owner`, `member`; invitation status and state `pending`, `accepted`, `revoked`,
`expired`; `signedInAsInvitee` yes or no.

## State tests

One per page and applicable state, in both languages (004b's way), plus one test that each page's
not-applicable entries agree with the API description (004b FR-008), unit tests of `nextPath()`
(refuses `//evil` and absolute URLs) and `secretFromPath()`, and tests of the header (redirect of
`/`, the switch on opening an organization, signed-out links).
