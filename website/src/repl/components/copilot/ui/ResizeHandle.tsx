import { setAICopilotSidebarWidth } from '@src/settings.mjs';
import type { KeyboardEvent, PointerEvent } from 'react';
import { clampWidth, MAX_WIDTH, MIN_WIDTH } from './useSidebarLayout';

const KEY_STEP = 16;

// Pointer capture keeps the drag on the handle, so no document listeners are needed.
export default function ResizeHandle({ width }: { width: number }) {
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      setAICopilotSidebarWidth(clampWidth(window.innerWidth - e.clientX));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const delta = { ArrowLeft: KEY_STEP, ArrowRight: -KEY_STEP }[e.key];
    if (!delta) return;
    e.preventDefault();
    setAICopilotSidebarWidth(clampWidth(width + delta));
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize copilot"
      aria-valuenow={width}
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={MAX_WIDTH}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
      className="absolute inset-y-0 -left-0.5 z-10 w-1 cursor-col-resize touch-none hover:bg-foreground/20 focus-visible:bg-foreground/30 focus-visible:outline-none"
    />
  );
}
