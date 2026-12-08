/** What one layer does during one cycle. */
export type Cell = {
  count: number;
  low: number | null;
  high: number | null;
  energy: number;
  /** The cycle uses randomness, so what plays may differ from what is drawn. */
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
  endLine: number;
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
};

export type Layer = Omit<LayerSource, 'pattern'> & { cells: Array<Cell | undefined> };

export type Warning = { layer: string; message: string };

export type SongMapSnapshot = {
  layers: Layer[];
  length: number;
  done: number;
  total: number;
  warnings: Warning[];
};
