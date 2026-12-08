import { useState, type PointerEvent } from 'react';
import { onRanges } from '../mask';
import { setRange } from '../rewrite';

export type DragKind = 'start' | 'end' | 'cut';
type Drag = { kind: DragKind; range: [number, number]; anchor: number; cycle: number };

function nextBits(bits: boolean[], drag: Drag): boolean[] {
  const [start, end] = drag.range;
  const length = bits.length;
  if (drag.kind === 'start') {
    const to = Math.max(0, Math.min(drag.cycle, end - 1));
    return setRange(bits, to, start, to < start);
  }
  if (drag.kind === 'end') {
    const to = Math.max(start + 1, Math.min(drag.cycle + 1, length));
    return setRange(bits, end, to, to > end);
  }
  return setRange(bits, Math.min(drag.anchor, drag.cycle), Math.max(drag.anchor, drag.cycle) + 1, false);
}

/** Dragging a range edge or shift-dragging a cut, in cycles; calls onDone with the new on/off flags. */
export function useMaskDrag(bits: boolean[] | null, cellWidth: number, onDone: (bits: boolean[], x: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const cycleAt = (e: PointerEvent<HTMLElement>, area: HTMLElement) =>
    Math.max(0, Math.floor((e.clientX - area.getBoundingClientRect().left) / cellWidth));

  const begin = (kind: DragKind, range: [number, number]) => (e: PointerEvent<HTMLElement>) => {
    if (!bits) return;
    e.preventDefault();
    e.stopPropagation();
    const area = e.currentTarget.closest('[data-lane-area]') as HTMLElement;
    area.setPointerCapture(e.pointerId);
    const cycle = cycleAt(e, area);
    setDrag({ kind, range, anchor: cycle, cycle });
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    if (drag) setDrag({ ...drag, cycle: Math.min(bits!.length - 1, cycleAt(e, e.currentTarget)) });
  };
  const end = (e: PointerEvent<HTMLElement>) => {
    if (!drag || !bits) return;
    const next = nextBits(bits, drag);
    setDrag(null);
    if (next.some((bit, i) => bit !== bits[i])) onDone(next, e.clientX);
  };
  const preview = drag && bits ? onRanges(nextBits(bits, drag), bits.length) : null;
  return { begin, move, end, preview, dragging: drag?.kind ?? null };
}
