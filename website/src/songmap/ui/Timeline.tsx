import { useStore } from '@nanostores/react';
import { useCallback, useMemo, useRef, type WheelEvent } from 'react';
import type { SongMapSnapshot } from '../types';
import { laneColor } from './colors';
import { useElementWidth } from './hooks';
import Lane from './Lane';
import Playhead from './Playhead';
import Ruler from './Ruler';
import SectionBar from './SectionBar';
import { canSeek, seek } from '../clock';
import type { GetEditor } from './types';
import { clampZoom, DENSE_LAYERS, songMapZoom } from './store';
import { useLaneMasks } from './useLaneMasks';
import './timeline.css';

const NAME_WIDTH = 116;
const MIN_CELL = 3;
const NO_BORDERS: number[] = [];

type Props = {
  snapshot: SongMapSnapshot;
  editor: GetEditor;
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
  const laneHeight = layers.length >= DENSE_LAYERS ? 26 : 40;
  const masks = useLaneMasks(layers, length);
  const borders = useMemo(() => snapshot.form?.sections.map((section) => section.start) ?? NO_BORDERS, [snapshot.form]);
  const getClock = useCallback(() => editor()?.repl.scheduler, [editor]);
  const clock = getClock();
  const onSeek = clock && canSeek(clock) ? (cycle: number) => seek(clock, cycle) : undefined;

  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    songMapZoom.set(clampZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
  };

  return (
    <div ref={scrollRef} className="songmap-scroll" onWheel={onWheel}>
      <div className="songmap-canvas" style={{ width: NAME_WIDTH + length * cellWidth }}>
        <div className="songmap-head">
          {snapshot.form && (
            <SectionBar
              form={snapshot.form}
              cellWidth={cellWidth}
              nameWidth={NAME_WIDTH}
              editor={editor}
              onSeek={onSeek}
            />
          )}
          <Ruler length={length} cellWidth={cellWidth} nameWidth={NAME_WIDTH} onSeek={onSeek} />
        </div>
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
            borders={borders}
          />
        ))}
        <Playhead clock={getClock} length={length} cellWidth={cellWidth} offset={NAME_WIDTH} scrollRef={scrollRef} />
      </div>
    </div>
  );
}
