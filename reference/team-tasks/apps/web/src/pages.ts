// The web app's page list (spec 004b FR-014): every page and slot fill, from the modules' web/
// folders. A listed page is served at its path. Keep the lists written in place, so a duplicate
// literal path fails `pnpm typecheck`.
import type { SlotFill } from '@joistkit/web-primitives';
import { signInPage, signUpInvitedPage, signUpPage } from './auth/web/public.js';
import { acceptPage, invitationPage, invitationsPage, newInvitationPage } from './invitations/web/public.js';
import { memberPage, membersPage } from './members-roles/web/public.js';
import { organizationPage } from './organizations/web/public.js';

export const pages = [signUpPage, signUpInvitedPage, signInPage, organizationPage, invitationsPage, newInvitationPage, invitationPage, acceptPage, membersPage, memberPage] as const;
export const slots: readonly SlotFill[] = [];

/** Pages a signed-out person may open (spec 006 contracts/screens.md); every other page needs sign-in. */
export const publicPaths = ['/sign-up', '/sign-up/invited', '/sign-in', '/invitations/accept/:id'] as const;
