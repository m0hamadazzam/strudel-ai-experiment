import { useStore } from '@nanostores/react';
import { useEffect, useEffectEvent, useState, type RefObject } from 'react';
import { editorCursor, layerAtOffset } from '../editor';
import { songMapOpen } from './store';

export function useToggleShortcut() {
  const toggle = useEffectEvent(() => songMapOpen.set(!songMapOpen.get()));
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.code !== 'KeyM') return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);
}

export function useCursorLane() {
  const { head, code } = useStore(editorCursor);
  return layerAtOffset(code, head);
}

export function useElementWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}
