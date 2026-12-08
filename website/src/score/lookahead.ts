type Hap = { value: unknown; whole?: { begin: { valueOf(): number } } | null; hasOnset(): boolean };
export type Queryable = { queryArc(begin: number, end: number): Hap[] };

const truthy = (value: unknown) => value !== false && value !== 0 && value !== '~' && value != null;

export function isOn(sections: Queryable, cycle: number) {
  return sections.queryArc(cycle, cycle + 0.5).some((hap) => truthy(hap.value));
}

// The first cycle within `horizon` cycles after `time` where the sections switch on, or null.
export function nextRise(sections: Queryable, time: number, horizon: number, on = isOn) {
  for (let cycle = Math.floor(time) + 1; cycle <= time + horizon; cycle++) {
    if (on(sections, cycle) && !on(sections, cycle - 1)) return cycle;
  }
  return null;
}

export const upcoming = (pattern: Queryable, time: number, span: number) =>
  pattern.queryArc(time, time + span).filter((hap) => hap.hasOnset());

// Patterns are pure functions of time, so per-cycle answers can be memoized.
export function cached(on: typeof isOn) {
  const memo = new WeakMap<Queryable, Map<number, boolean>>();
  return (sections: Queryable, cycle: number) => {
    let cycles = memo.get(sections);
    if (!cycles) memo.set(sections, (cycles = new Map()));
    if (!cycles.has(cycle)) cycles.set(cycle, on(sections, cycle));
    return cycles.get(cycle)!;
  };
}
