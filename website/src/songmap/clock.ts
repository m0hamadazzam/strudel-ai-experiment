export type Clock = {
  started: boolean;
  cps: number;
  now(): number;
  lastBegin?: number;
  lastEnd?: number;
  num_ticks_since_checkpoint?: number;
};

export const canSeek = (clock: Clock) => typeof clock.num_ticks_since_checkpoint === 'number';

// Restarting the checkpoint makes Strudel's Cyclist continue from the given cycle on its next tick.
export function seek(clock: Clock, cycle: number) {
  if (!canSeek(clock)) return false;
  clock.lastBegin = cycle;
  clock.lastEnd = cycle;
  clock.num_ticks_since_checkpoint = 0;
  return true;
}
