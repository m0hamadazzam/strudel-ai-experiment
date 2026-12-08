import { useStore } from '@nanostores/react';
import { MapIcon } from '@heroicons/react/16/solid';
import { useCallback, useEffect, type MouseEvent } from 'react';
import { blockForLayer, highlightBlock } from '../editor';
import { setSongMapVisible, songMapState } from '../session';
import { laneColor } from './colors';
import EditPopover from './EditPopover';
import Empty from './Empty';
import Header from './Header';
import HeightHandle from './HeightHandle';
import { useCursorLane, useToggleShortcut } from './hooks';
import type { MapEditor } from './scheduler';
import { selectedLane, songMapHeight, songMapOpen } from './store';
import Timeline from './Timeline';
import './songmap.css';

type Props = { context: { editorRef?: { current?: MapEditor } } };

// Clicks in the map must not take focus away from the code editor.
const keepEditorFocus = (e: MouseEvent) => e.preventDefault();

function Panel({ editor }: { editor: () => MapEditor | undefined }) {
  const state = useStore(songMapState);
  const height = useStore(songMapHeight);
  const selected = useStore(selectedLane);
  const active = useCursorLane();
  const layers = state.snapshot?.layers ?? [];

  const onSelect = useCallback(
    (id: string) => {
      const mirror = editor();
      const next = selectedLane.get() === id ? null : id;
      selectedLane.set(next);
      if (!mirror) return;
      const index = songMapState.get().snapshot?.layers.findIndex((layer) => layer.id === id) ?? 0;
      const name = songMapState.get().snapshot?.layers[index]?.name ?? '';
      const block = next ? blockForLayer(mirror.editor.state.doc.toString(), next) : null;
      highlightBlock(mirror.editor, block, laneColor(name, index));
    },
    [editor],
  );

  return (
    <section aria-label="Song map" className="songmap" style={{ height }} onMouseDown={keepEditorFocus}>
      <HeightHandle height={height} />
      <Header state={state} onSelect={onSelect} editor={editor} />
      <div className="songmap-body" data-stale={state.stale}>
        {layers.length ? (
          <Timeline
            snapshot={state.snapshot!}
            editor={editor}
            selected={selected}
            active={active}
            onSelect={onSelect}
          />
        ) : (
          <Empty editor={editor} />
        )}
      </div>
      <EditPopover editor={editor} />
    </section>
  );
}

export default function SongMap({ context }: Props) {
  const open = useStore(songMapOpen);
  const { editorRef } = context;
  const editor = useCallback(() => editorRef?.current, [editorRef]);
  useToggleShortcut();
  useEffect(() => setSongMapVisible(open), [open]);
  if (open) return <Panel editor={editor} />;
  return (
    <button className="songmap-collapsed" onMouseDown={keepEditorFocus} onClick={() => songMapOpen.set(true)}>
      <MapIcon className="h-3.5 w-3.5" />
      Song map <kbd>⌥M</kbd>
    </button>
  );
}
