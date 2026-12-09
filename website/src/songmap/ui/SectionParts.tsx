import { useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { moveBorder, type FormPart } from '../sections';
import { sectionColor } from './colors';

type SegmentProps = {
  part: FormPart;
  start: number;
  cellWidth: number;
  editable: boolean;
  onKey: (e: KeyboardEvent<HTMLButtonElement>) => void;
  onRename: (name: string | null) => void;
  renaming: boolean;
  onSeek?: (cycle: number) => void;
};

export function Segment({ part, start, cellWidth, editable, onKey, onRename, renaming, onSeek }: SegmentProps) {
  const color = sectionColor(part.name);
  const style = { left: start * cellWidth, width: part.cycles * cellWidth, color, background: `${color}2e` };
  if (renaming) {
    const done = (value: string | null) => onRename(value === null ? null : value.trim());
    return (
      <input
        className="songmap-section songmap-section-input"
        style={style}
        aria-label={`Rename section ${part.name}`}
        defaultValue={part.name}
        autoFocus
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') done(e.currentTarget.value);
          if (e.key === 'Escape') done(null);
        }}
        onBlur={(e) => done(e.currentTarget.value)}
      />
    );
  }
  return (
    <button
      className="songmap-section"
      style={style}
      aria-label={`${part.name}, cycles ${start} to ${start + part.cycles}`}
      title={editable ? 'Enter: rename · ⌘D: duplicate · Delete: remove' : 'Edit form() in the code'}
      onClick={(e) => {
        e.currentTarget.focus();
        onSeek?.(start);
      }}
      onDoubleClick={() => editable && onRename('')}
      onKeyDown={onKey}
    >
      <span className="songmap-section-name">{part.name}</span>
      <span className="songmap-section-length">{part.cycles}</span>
    </button>
  );
}

type BordersProps = {
  parts: FormPart[];
  starts: number[];
  cellWidth: number;
  track: RefObject<HTMLDivElement | null>;
  onPreview: (parts: FormPart[] | null) => void;
  commit: (parts: FormPart[]) => void;
};

// Draggable, and arrow keys move them one cycle (four with Shift).
export function Borders({ parts, starts, cellWidth, track, onPreview, commit }: BordersProps) {
  const [dragging, setDragging] = useState<{ index: number; next: FormPart[] } | null>(null);
  const cycleAt = (e: PointerEvent<HTMLElement>) =>
    (e.clientX - track.current!.getBoundingClientRect().left) / cellWidth;
  const update = (next: typeof dragging) => {
    setDragging(next);
    onPreview(next?.next ?? null);
  };
  return parts.slice(0, -1).map((part, index) => (
    <i
      key={index}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={`Border between ${part.name} and ${parts[index + 1].name}`}
      aria-valuenow={starts[index + 1]}
      aria-valuemin={starts[index] + 1}
      aria-valuemax={starts[index + 1] + parts[index + 1].cycles - 1}
      className="songmap-section-border"
      style={{ left: starts[index + 1] * cellWidth }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const step = (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 4 : 1);
        commit(moveBorder(parts, index, starts[index + 1] + step));
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        update({ index, next: parts });
      }}
      onPointerMove={(e) => dragging && update({ index, next: moveBorder(parts, index, cycleAt(e)) })}
      onPointerUp={() => {
        if (dragging) commit(dragging.next);
        update(null);
      }}
    />
  ));
}
