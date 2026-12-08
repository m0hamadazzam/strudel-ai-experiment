import { setIsAICopilotSidebarOpened, useSettings } from '@src/settings.mjs';
import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react';
import type { EditorRef } from '../agent/editor';

export const MIN_WIDTH = 280;
export const MAX_WIDTH = 720;
const NARROW_QUERY = '(max-width: 767px)';

export const clampWidth = (width: number) => Math.round(Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, width)));

const subscribeNarrow = (onChange: () => void) => {
  const media = window.matchMedia(NARROW_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

export const useIsNarrow = () =>
  useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );

function useShortcut(key: string, onTrigger: () => void) {
  const trigger = useEffectEvent(onTrigger);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== key) return;
      e.preventDefault();
      trigger();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [key]);
}

// Cmd/Ctrl+I opens the sidebar and focuses the composer, or closes it when focus is already inside.
export function useSidebarToggle(editorRef?: EditorRef) {
  const { isAICopilotSidebarOpen: isOpen, aiCopilotSidebarWidth } = useSettings();
  const panelRef = useRef<HTMLElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const focusOnOpen = useRef(false);

  useEffect(() => {
    if (!isOpen || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    composerRef.current?.focus();
  }, [isOpen]);

  const open = () => {
    focusOnOpen.current = true;
    setIsAICopilotSidebarOpened(true);
  };
  const close = () => {
    setIsAICopilotSidebarOpened(false);
    editorRef?.current?.editor?.focus();
  };

  useShortcut('i', () => {
    if (!isOpen) open();
    else if (panelRef.current?.contains(document.activeElement)) close();
    else composerRef.current?.focus();
  });

  return { isOpen, width: clampWidth(aiCopilotSidebarWidth), open, close, panelRef, composerRef };
}
