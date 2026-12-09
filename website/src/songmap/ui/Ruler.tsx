import type { MouseEvent } from 'react';

type Props = { length: number; cellWidth: number; nameWidth: number; onSeek?: (cycle: number) => void };

const labelStep = (cellWidth: number) => [4, 8, 16, 32, 64].find((step) => step * cellWidth >= 28) ?? 64;

export default function Ruler({ length, cellWidth, nameWidth, onSeek }: Props) {
  const step = labelStep(cellWidth);
  const ticks = Array.from({ length: Math.floor(length / 4) + 1 }, (_, i) => i * 4);
  const seek = (e: MouseEvent<HTMLDivElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    onSeek?.(Math.max(0, Math.min(length - 1, Math.floor(x / cellWidth))));
  };
  return (
    <div className="songmap-ruler">
      <div className="songmap-corner" style={{ width: nameWidth }}>
        cycle
      </div>
      <div
        className="songmap-ticks"
        style={{ width: length * cellWidth, cursor: onSeek ? 'pointer' : 'default' }}
        onClick={seek}
        title={onSeek ? 'Jump to this cycle' : 'Jumping needs the default scheduler'}
      >
        {ticks.map((cycle) => (
          <span
            key={cycle}
            className={cycle % 8 === 0 ? 'songmap-tick songmap-tick-bar' : 'songmap-tick'}
            style={{ left: cycle * cellWidth }}
          >
            {cycle % step === 0 && cycle < length ? cycle : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
