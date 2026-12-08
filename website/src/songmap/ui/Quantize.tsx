import { useStore } from '@nanostores/react';
import { useEffect } from 'react';
import { landsAt, quantizeCycles } from '../quantize';
import type { MapEditor } from './scheduler';

const OPTIONS = [
  [0, 'now'],
  [4, '4'],
  [8, '8'],
] as const;

function Landing({ editor }: { editor: () => MapEditor | undefined }) {
  const at = useStore(landsAt);
  useEffect(() => {
    if (at === null) return;
    const timer = setInterval(() => {
      const clock = editor()?.repl.scheduler;
      if (!clock?.started || clock.now() >= at) landsAt.set(null);
    }, 100);
    return () => clearInterval(timer);
  }, [at, editor]);
  return at === null ? null : <span className="songmap-chip songmap-chip-landing">change lands at cycle {at}</span>;
}

export default function Quantize({ editor }: { editor: () => MapEditor | undefined }) {
  const every = useStore(quantizeCycles);
  return (
    <>
      <Landing editor={editor} />
      <div
        className="songmap-segment"
        role="radiogroup"
        aria-label="When evaluated changes play"
        title="When evaluated changes start playing"
      >
        <span>edits</span>
        {OPTIONS.map(([value, label]) => (
          <button key={value} role="radio" aria-checked={every === value} onClick={() => quantizeCycles.set(value)}>
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
