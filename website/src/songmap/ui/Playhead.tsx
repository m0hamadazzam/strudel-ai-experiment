import { useEffect, useRef, type RefObject } from 'react';
import type { Scheduler } from './scheduler';

type Props = {
  scheduler: () => Scheduler | undefined;
  length: number;
  cellWidth: number;
  offset: number;
  scrollRef: RefObject<HTMLDivElement | null>;
};

function follow(scroller: HTMLDivElement | null, x: number, offset: number) {
  if (!scroller) return;
  const left = scroller.scrollLeft + offset;
  if (x < left || x > scroller.scrollLeft + scroller.clientWidth - 24) scroller.scrollLeft = x - offset - 24;
}

/** The yellow line that follows Strudel's clock; it moves the DOM directly so React never re-renders per frame. */
export default function Playhead({ scheduler, length, cellWidth, offset, scrollRef }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    let last = NaN;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const clock = scheduler();
      if (!clock || !ref.current) return;
      const cycles = clock.started ? clock.now() : (clock.lastEnd ?? 0);
      const position = ((cycles % length) + length) % length;
      const x = Math.round(offset + position * cellWidth);
      if (x === last) return;
      last = x;
      ref.current.style.transform = `translateX(${x}px)`;
      if (ref.current.dataset.playing !== String(clock.started)) ref.current.dataset.playing = String(clock.started);
      const cycle = String(Math.floor(position));
      if (label.current!.textContent !== cycle) label.current!.textContent = cycle;
      if (clock.started) follow(scrollRef.current, x, offset);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [scheduler, length, cellWidth, offset, scrollRef]);
  return (
    <div ref={ref} className="songmap-playhead" aria-hidden>
      <span ref={label} />
    </div>
  );
}
