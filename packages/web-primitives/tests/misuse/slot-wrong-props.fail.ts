// Case h: a slot fill whose component props do not match the extension point (a detail page's
// points pass `{ record }`).
import { slot } from '@joistkit/web-primitives';
import { noteDetail } from '../fixture/notes/web/pages/note-detail.tsx';

const Panel = (props: { note: string }) => props.note;

// expect-error TS2345: Argument of type '(props: { note: string; }) => string' is not assignable
export const fill = slot(noteDetail.slots.sidebar, Panel);
