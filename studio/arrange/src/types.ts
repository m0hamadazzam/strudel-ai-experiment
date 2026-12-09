// The parts of Strudel's pattern API this package uses.
export type Time = { valueOf(): number };
export type Span = { begin: Time; end: Time };

export type Hap = {
  whole?: Span | null;
  part: Span;
  value: unknown;
  hasOnset(): boolean;
  withValue(fn: (value: unknown) => unknown): Hap;
};

export type Pattern = {
  __pure?: unknown;
  queryArc(begin: number, end: number): Hap[];
  filterHaps(test: (hap: Hap) => boolean): Pattern;
  withHap(fn: (hap: Hap) => Hap): Pattern;
};

export type Core = {
  register(name: string, fn: (...args: never[]) => Pattern, patternify?: boolean): unknown;
  stack(...patterns: Pattern[]): Pattern;
  logger(message: string, type?: string): void;
  Pattern: new (query: (state: { span: Span }) => Hap[]) => Pattern;
};
