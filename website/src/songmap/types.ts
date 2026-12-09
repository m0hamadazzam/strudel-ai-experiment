export type Cell = {
  count: number;
  low: number | null;
  high: number | null;
  // The block uses randomness and this cycle differs between seeds, so what plays may differ.
  maybe: boolean;
};

export type Block = {
  label: string;
  name: string;
  muted: boolean;
  start: number;
  end: number;
  exprStart: number;
  exprEnd: number;
  line: number;
};

export type Haps = Array<{
  whole?: { begin: { valueOf(): number } } | null;
  value: Record<string, unknown> | unknown;
  hasOnset(): boolean;
}>;

export type QueryablePattern = {
  queryArc(begin: number, end: number, controls?: Record<string, unknown>): Haps;
};

export type LayerSource = {
  id: string;
  name: string;
  key: string;
  pattern: QueryablePattern;
  muted: boolean;
  random: boolean;
  block?: Block;
  // Cycles where the block's .during() hides it.
  hidden?: boolean[];
};

export type Layer = Omit<LayerSource, 'pattern'> & { cells: Array<Cell | undefined> };

import type { Form } from '@studio/arrange';

export type Warning = { layer: string; message: string };

export type SongMapSnapshot = {
  layers: Layer[];
  length: number;
  done: number;
  total: number;
  warnings: Warning[];
  form: Form | null;
};
