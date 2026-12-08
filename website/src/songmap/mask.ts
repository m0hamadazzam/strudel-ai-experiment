// Reads and writes one-cycle-per-step masks such as "<0!4 1!28>".
const ON = new Set(['1', 'x', 't', 'true']);
const OFF = new Set(['0', '~', '-', 'f', 'false']);

type Step = { token: string; weight: number };

function splitTopLevel(body: string): string[] | null {
  const tokens: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of body) {
    if ('[<{('.includes(char)) depth++;
    if (']>})'.includes(char)) depth--;
    if (depth < 0) return null;
    if (depth === 0 && /\s/.test(char)) {
      if (current) tokens.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current) tokens.push(current);
  return depth === 0 ? tokens : null;
}

function readToken(raw: string, steps: Step[]): boolean {
  if (raw === '!' || raw === '_') {
    if (!steps.length) return false;
    steps.push({ ...steps[steps.length - 1], weight: 1 });
    return true;
  }
  const parts = raw.match(/^(.+?)(?:([!@])(\d+))?$/s);
  if (!parts) return false;
  const [, token, op, count] = parts;
  const n = count ? Number(count) : 1;
  if (n < 1) return false;
  if (op === '!') for (let i = 0; i < n; i++) steps.push({ token, weight: 1 });
  else steps.push({ token, weight: n });
  return true;
}

function readSteps(source: string): { steps: Step[]; stretch: number } | null {
  const match = source.trim().match(/^<(.*)>(?:\/(\d+))?$/s);
  const tokens = match && splitTopLevel(match[1]);
  if (!tokens?.length) return null;
  const steps: Step[] = [];
  if (!tokens.every((raw) => readToken(raw, steps))) return null;
  return { steps, stretch: match![2] ? Number(match![2]) : 1 };
}

export function alternationLength(source: string): number | null {
  const read = readSteps(source);
  return read ? read.steps.reduce((sum, step) => sum + step.weight, 0) * read.stretch : null;
}

/** One on/off flag per cycle, or null when the mask is not a plain on/off sequence. */
export function parseMask(source: string): boolean[] | null {
  const read = readSteps(source);
  if (!read) return null;
  const bits: boolean[] = [];
  for (const { token, weight } of read.steps) {
    const on = ON.has(token) ? true : OFF.has(token) ? false : null;
    if (on === null) return null;
    for (let i = 0; i < weight * read.stretch; i++) bits.push(on);
  }
  return bits;
}

export function formatMask(bits: boolean[]): string {
  const runs: string[] = [];
  for (let i = 0; i < bits.length;) {
    let end = i;
    while (end < bits.length && bits[end] === bits[i]) end++;
    const length = end - i;
    runs.push(`${bits[i] ? 1 : 0}${length > 1 ? `!${length}` : ''}`);
    i = end;
  }
  return `<${runs.join(' ')}>`;
}

export const maskAt = (bits: boolean[], cycle: number) => bits[((cycle % bits.length) + bits.length) % bits.length];

export function onRanges(bits: boolean[], length: number): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  for (let cycle = 0; cycle < length; cycle++) {
    if (!maskAt(bits, cycle)) continue;
    const last = ranges[ranges.length - 1];
    if (last && last[1] === cycle) last[1] = cycle + 1;
    else ranges.push([cycle, cycle + 1]);
  }
  return ranges;
}
