// Module notifications-email (spec 006): sends the app's emails through SMTP. No table, no
// operation: other modules call its public sendEmail.
import { defineModule } from '@joistkit/primitives';

export const notificationsEmail = defineModule({ id: 'notifications-email' });
