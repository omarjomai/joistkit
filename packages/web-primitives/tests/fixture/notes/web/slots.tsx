// The "notes" fixture's slot fill (spec 004b US5): a small panel in the note detail sidebar. It is
// the one hand-written component of the example (SC-002).
import { slot, type SlotProps } from '@joistkit/web-primitives';
import { noteDetail } from './pages/note-detail.tsx';

function SlugPanel({ record }: SlotProps<typeof noteDetail.slots.sidebar>) {
  return <p className="text-sm text-muted">/{record.slug}</p>;
}

export const fills = [slot(noteDetail.slots.sidebar, SlugPanel)];
