import { useStore } from '@nanostores/react';
import { useMemo } from 'react';
import { blockForLayer, editorCursor } from '../editor';
import { readMask, type EditableMask } from '../rewrite';
import type { Block, Layer } from '../types';

export type LaneMask = { block: Block; mask: EditableMask } | { reason: string };

/** Each lane's mask as written in the code right now, so edits start from what the user sees. */
export function useLaneMasks(layers: Layer[], length: number) {
  const { code } = useStore(editorCursor);
  return useMemo(() => {
    const masks = new Map<string, LaneMask>();
    for (const layer of layers) {
      const block = blockForLayer(code, layer.id);
      if (!block) {
        masks.set(layer.id, { reason: 'not a $name: block' });
        continue;
      }
      const mask = readMask(code, block, length);
      masks.set(layer.id, 'bits' in mask ? { block, mask } : mask);
    }
    return masks;
  }, [code, layers, length]);
}
