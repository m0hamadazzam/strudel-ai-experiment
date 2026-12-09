import { memo, useEffect, useRef, type MouseEvent } from 'react';
import type { Layer } from '../types';
import { drawLane } from './drawLane';
import MaskArea from './MaskArea';
import type { LaneMask } from './useLaneMasks';

type Props = {
  layer: Layer;
  color: string;
  cellWidth: number;
  height: number;
  nameWidth: number;
  selected: boolean;
  active: boolean;
  onSelect: (id: string) => void;
  onSeek?: (cycle: number) => void;
  mask?: LaneMask;
  borders: number[];
};

const describe = (layer: Layer, cycle: number) => {
  const cell = layer.cells[cycle];
  if (!cell) return `cycle ${cycle} · mapping…`;
  const notes = layer.hidden?.[cycle]
    ? 'hidden by .during()'
    : cell.count
      ? `${cell.count} event${cell.count > 1 ? 's' : ''}`
      : 'silent';
  return `${layer.name} · cycle ${cycle} · ${notes}${cell.maybe ? ' · random, may differ' : ''}`;
};

function Lane({
  layer,
  color,
  cellWidth,
  height,
  nameWidth,
  selected,
  active,
  onSelect,
  onSeek,
  mask,
  borders,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    drawLane(canvas.current!, layer.cells, {
      color,
      cellWidth,
      height,
      muted: layer.muted,
      hidden: layer.hidden,
      borders,
    });
  }, [layer.cells, layer.muted, layer.hidden, borders, color, cellWidth, height]);

  const cycleAt = (e: MouseEvent<HTMLCanvasElement>) => Math.floor(e.nativeEvent.offsetX / cellWidth);
  return (
    <div className="songmap-lane" data-selected={selected} data-active={active} style={{ height }}>
      <button
        className="songmap-name"
        style={{ width: nameWidth, color: layer.muted ? undefined : color, borderColor: active ? color : undefined }}
        onClick={() => onSelect(layer.id)}
        aria-pressed={selected}
        title={`Show $${layer.name} in the code`}
      >
        {layer.name}
        {layer.muted && <span className="songmap-muted">muted</span>}
      </button>
      <MaskArea layer={layer} color={color} cellWidth={cellWidth} mask={mask}>
        <canvas
          ref={canvas}
          onClick={(e) => !e.shiftKey && onSeek?.(cycleAt(e))}
          onMouseMove={(e) => (e.currentTarget.title = describe(layer, cycleAt(e)))}
          style={{ cursor: onSeek ? 'pointer' : 'default' }}
        />
      </MaskArea>
    </div>
  );
}

export default memo(Lane);
