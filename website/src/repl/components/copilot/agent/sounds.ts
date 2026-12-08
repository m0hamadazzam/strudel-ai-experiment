import { soundMap } from '@strudel/webaudio';

const MAX_SOUNDS = 120;

type SoundEntry = [string, { data?: { samples?: unknown; tag?: string } }];

function describe([name, { data }]: SoundEntry) {
  const samples = data?.samples;
  const count = Array.isArray(samples) ? samples.length : samples ? Object.keys(samples).length : 0;
  return count > 1 ? `${name} (${count} variants, pick with :n)` : name;
}

function summarize(all: SoundEntry[]) {
  const banks = new Set<string>();
  const other: SoundEntry[] = [];
  for (const entry of all) {
    const [name, { data }] = entry;
    if (data?.tag === 'drum-machines' && name.includes('_')) banks.add(name.slice(0, name.indexOf('_')));
    else other.push(entry);
  }
  return {
    loaded: true,
    total: all.length,
    drumMachineBanks: [...banks].sort(),
    howToUseBanks: 's("bd sd").bank("RolandTR909")',
    sounds: other.slice(0, MAX_SOUNDS).map(describe),
    truncated: other.length > MAX_SOUNDS,
    tip: 'Call list_sounds with a query to search all sounds.',
  };
}

export function listSounds(query = '') {
  const all = (Object.entries(soundMap.get() || {}) as SoundEntry[]).filter(([name]) => !name.startsWith('_'));
  if (all.length === 0) {
    return {
      loaded: false,
      note: 'No sounds are loaded yet. Use the default drum names (bd, sd, hh, ...) and basic synths (sine, square, sawtooth, triangle).',
    };
  }
  const q = query.toLowerCase().trim();
  if (!q) return summarize(all);
  const matches = all.filter(([name]) => name.toLowerCase().includes(q));
  return {
    loaded: true,
    query: q,
    matches: matches.slice(0, MAX_SOUNDS).map(describe),
    truncated: matches.length > MAX_SOUNDS,
  };
}
