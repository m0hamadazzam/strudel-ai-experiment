import { ExclamationTriangleIcon, MinusIcon, PlusIcon, XMarkIcon } from '@heroicons/react/16/solid';
import type { SongMapState } from '../session';
import Quantize from './Quantize';
import type { GetEditor } from './types';
import { clampZoom, DENSE_LAYERS, songMapOpen, songMapZoom } from './store';

type Props = { state: SongMapState; onSelect: (id: string) => void };
type HeaderProps = Props & { editor: GetEditor };

function Status({ state }: { state: SongMapState }) {
  const { snapshot, stale, error } = state;
  if (stale) {
    return (
      <span className="songmap-chip songmap-chip-stale" title={error ?? undefined}>
        <span className="songmap-chip-text">code error · showing the last good map</span>
      </span>
    );
  }
  if (snapshot && snapshot.done < snapshot.total) {
    return <span className="songmap-progress">mapping {Math.round((100 * snapshot.done) / snapshot.total)}%</span>;
  }
  return null;
}

function Warnings({ state, onSelect }: Props) {
  const warnings = state.snapshot?.warnings ?? [];
  if (!warnings.length) return null;
  const [first, ...rest] = warnings;
  return (
    <button
      className="songmap-chip songmap-chip-warning"
      onClick={() => onSelect(first.layer)}
      title={warnings.map((warning) => warning.message).join('\n')}
    >
      <ExclamationTriangleIcon className="h-3 w-3 shrink-0" />
      <span className="songmap-chip-text">{first.message}</span>
      {rest.length > 0 && <span className="opacity-60">+{rest.length}</span>}
    </button>
  );
}

export default function Header({ state, onSelect, editor }: HeaderProps) {
  const length = state.snapshot?.length;
  const layers = state.snapshot?.layers.length ?? 0;
  const zoomBy = (factor: number) => songMapZoom.set(clampZoom(songMapZoom.get() * factor));
  return (
    <header className="songmap-header">
      <h2>
        <span className="text-foreground">Song map</span>
        {length ? ` · ${length} cycles` : ''}
        {layers >= DENSE_LAYERS ? ` · ${layers} layers` : ''}
        <span className="songmap-subtle"> · computed from your code</span>
      </h2>
      <Status state={state} />
      <Warnings state={state} onSelect={onSelect} />
      <div className="songmap-tools">
        <Quantize editor={editor} />
        <button onClick={() => zoomBy(1 / 1.25)} aria-label="Zoom out" title="Zoom out (Ctrl + wheel)">
          <MinusIcon className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => zoomBy(1.25)} aria-label="Zoom in" title="Zoom in (Ctrl + wheel)">
          <PlusIcon className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => songMapOpen.set(false)} aria-label="Close song map" title="Close (⌥M)">
          <XMarkIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
