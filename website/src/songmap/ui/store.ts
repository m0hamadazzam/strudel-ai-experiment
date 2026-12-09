import { atom } from 'nanostores';
import { persisted } from '../persisted';
import type { MaskEdit } from '../rewrite';

export const songMapOpen = persisted('strudel-songmap-open', false);
export const songMapHeight = persisted('strudel-songmap-height', 260);
export const songMapZoom = persisted('strudel-songmap-zoom', 1);
export const selectedLane = atom<string | null>(null);

export const MIN_HEIGHT = 120;
export const DENSE_LAYERS = 15;
export const clampHeight = (height: number) =>
  Math.round(Math.max(MIN_HEIGHT, Math.min(window.innerHeight * 0.7, height)));
export const clampZoom = (zoom: number) => Math.max(0.25, Math.min(4, zoom));

export type PendingEdit = {
  layer: string;
  name: string;
  color: string;
  bits: boolean[];
  edit: MaskEdit;
  code: string;
  x: number;
};

export const pendingEdit = atom<PendingEdit | null>(null);
