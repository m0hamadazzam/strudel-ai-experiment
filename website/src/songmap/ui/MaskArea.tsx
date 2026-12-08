import { useStore } from '@nanostores/react';
import type { ReactNode } from 'react';
import { editorCursor } from '../editor';
import { onRanges } from '../mask';
import { maskEdit } from '../rewrite';
import type { Layer } from '../types';
import { pendingEdit, type PendingEdit } from './store';
import type { LaneMask } from './useLaneMasks';
import { useMaskDrag } from './useMaskDrag';

type Props = { layer: Layer; color: string; cellWidth: number; mask?: LaneMask; children: ReactNode };

const Ghosts = ({ ranges, cellWidth, color }: { ranges: Array<[number, number]>; cellWidth: number; color: string }) =>
  ranges.map(([start, end]) => (
    <div
      key={start}
      className="songmap-ghost"
      style={{ left: start * cellWidth, width: (end - start) * cellWidth, borderColor: color }}
    />
  ));

type Begin = ReturnType<typeof useMaskDrag>['begin'];

const Handles = ({ range, cellWidth, begin }: { range: [number, number]; cellWidth: number; begin: Begin }) => (
  <>
    <i
      className="songmap-handle"
      style={{ left: range[0] * cellWidth }}
      onPointerDown={begin('start', range)}
      title="Drag to change where it starts"
    />
    <i
      className="songmap-handle"
      style={{ left: range[1] * cellWidth }}
      onPointerDown={begin('end', range)}
      title="Drag to change where it ends"
    />
  </>
);

const ghostOf = (preview: Array<[number, number]> | null, layer: string, pending: PendingEdit | null) =>
  preview ?? (pending?.layer === layer ? onRanges(pending.bits, pending.bits.length) : null);

/** The lane's canvas plus handles that move where the layer plays by rewriting its `.mask()`. */
export default function MaskArea({ layer, color, cellWidth, mask, children }: Props) {
  const pending = useStore(pendingEdit);
  const editable = mask && 'mask' in mask ? mask : null;
  const bits = editable?.mask.bits ?? null;
  const propose = (next: boolean[], x: number) => {
    const code = editorCursor.get().code;
    const edit = maskEdit(code, editable!.block, editable!.mask, next);
    pendingEdit.set({ layer: layer.id, name: layer.name, color, bits: next, edit, code, x });
  };
  const drag = useMaskDrag(bits, cellWidth, propose);
  const ranges = bits && !layer.muted ? onRanges(bits, bits.length) : [];
  const ghost = ghostOf(drag.preview, layer.id, pending);

  return (
    <div
      data-lane-area
      className="songmap-area"
      data-dragging={drag.dragging ?? undefined}
      onPointerDown={(e) => e.shiftKey && bits && drag.begin('cut', [0, 0])(e)}
      onPointerMove={drag.move}
      onPointerUp={drag.end}
    >
      {children}
      {ranges.map((range) => (
        <Handles key={range[0]} range={range} cellWidth={cellWidth} begin={drag.begin} />
      ))}
      {ghost && <Ghosts ranges={ghost} cellWidth={cellWidth} color={color} />}
      {mask && 'reason' in mask && (
        <span className="songmap-locked" title={`Can't rewrite from the map: ${mask.reason}`}>
          edit in code
        </span>
      )}
    </div>
  );
}
