import { persistentAtom } from '@nanostores/persistent';
import { atom } from 'nanostores';

const json = { encode: JSON.stringify, decode: JSON.parse };

export const songMapOpen = persistentAtom<boolean>('strudel-songmap-open', false, json);
export const songMapHeight = persistentAtom<number>('strudel-songmap-height', 260, json);
export const songMapZoom = persistentAtom<number>('strudel-songmap-zoom', 1, json);
export const selectedLane = atom<string | null>(null);

export const MIN_HEIGHT = 120;
export const clampHeight = (height: number) =>
  Math.round(Math.max(MIN_HEIGHT, Math.min(window.innerHeight * 0.7, height)));
export const clampZoom = (zoom: number) => Math.max(0.25, Math.min(4, zoom));

export type PendingEdit = {
  layer: string;
  name: string;
  color: string;
  bits: boolean[];
  edit: import('../rewrite').MaskEdit;
  code: string;
  x: number;
};

export const pendingEdit = atom<PendingEdit | null>(null);
