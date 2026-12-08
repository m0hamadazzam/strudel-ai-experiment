import { useStore } from '@nanostores/react';
import { useCallback, useRef, type WheelEvent } from 'react';
import type { SongMapSnapshot } from '../types';
import { laneColor } from './colors';
import { useElementWidth } from './hooks';
import Lane from './Lane';
import Playhead from './Playhead';
import Ruler from './Ruler';
import { canSeek, seek, type MapEditor } from './scheduler';
import { clampZoom, songMapZoom } from './store';
import { useLaneMasks } from './useLaneMasks';

const NAME_WIDTH = 116;
const MIN_CELL = 3;

type Props = {
  snapshot: SongMapSnapshot;
  editor: () => MapEditor | undefined;
  selected: string | null;
  active: string | null;
  onSelect: (id: string) => void;
};

export default function Timeline({ snapshot, editor, selected, active, onSelect }: Props) {
  const zoom = useStore(songMapZoom);
  const scrollRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(scrollRef);
  const { length, layers } = snapshot;
  const cellWidth = Math.max(MIN_CELL, ((width - NAME_WIDTH - 12) / length) * zoom);
  const laneHeight = layers.length >= 15 ? 26 : 40;
  const masks = useLaneMasks(layers, length);
  const scheduler = useCallback(() => editor()?.repl.scheduler, [editor]);
  const clock = scheduler();
  const onSeek = clock && canSeek(clock) ? (cycle: number) => seek(clock, cycle) : undefined;

  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    songMapZoom.set(clampZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
  };

  return (
    <div ref={scrollRef} className="songmap-scroll" onWheel={onWheel}>
      <div className="songmap-canvas" style={{ width: NAME_WIDTH + length * cellWidth }}>
        <Ruler length={length} cellWidth={cellWidth} nameWidth={NAME_WIDTH} onSeek={onSeek} />
        {layers.map((layer, index) => (
          <Lane
            key={layer.id}
            layer={layer}
            color={laneColor(layer.name, index)}
            cellWidth={cellWidth}
            height={laneHeight}
            nameWidth={NAME_WIDTH}
            selected={selected === layer.id}
            active={active === layer.id}
            onSelect={onSelect}
            onSeek={onSeek}
            mask={masks.get(layer.id)}
          />
        ))}
        <Playhead
          scheduler={scheduler}
          length={length}
          cellWidth={cellWidth}
          offset={NAME_WIDTH}
          scrollRef={scrollRef}
        />
      </div>
    </div>
  );
}
