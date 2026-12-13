// Case h, correct.
import { slot, type SlotProps } from '@joistkit/web-primitives';
import { noteDetail } from '../fixture/notes/web/pages/note-detail.tsx';

const Panel = (props: SlotProps<typeof noteDetail.slots.sidebar>) => props.record.slug;

export const fill = slot(noteDetail.slots.sidebar, Panel);
