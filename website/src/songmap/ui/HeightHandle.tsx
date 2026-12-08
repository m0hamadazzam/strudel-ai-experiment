import type { KeyboardEvent, PointerEvent } from 'react';
import { clampHeight, MIN_HEIGHT, songMapHeight } from './store';

const KEY_STEP = 24;

export default function HeightHandle({ height }: { height: number }) {
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const bottom = e.currentTarget.parentElement!.getBoundingClientRect().bottom;
    songMapHeight.set(clampHeight(bottom - e.clientY));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const delta = { ArrowUp: KEY_STEP, ArrowDown: -KEY_STEP }[e.key];
    if (!delta) return;
    e.preventDefault();
    songMapHeight.set(clampHeight(height + delta));
  };
  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize song map"
      aria-valuenow={height}
      aria-valuemin={MIN_HEIGHT}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
      className="songmap-resize"
    />
  );
}
