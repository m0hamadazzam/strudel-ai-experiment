export type Scheduler = {
  started: boolean;
  cps: number;
  now(): number;
  lastBegin?: number;
  lastEnd?: number;
  num_ticks_since_checkpoint?: number;
};

export type MapEditor = {
  editor: import('@codemirror/view').EditorView;
  repl: { scheduler: Scheduler };
  setCode(code: string): void;
  evaluate(autostart?: boolean): Promise<void>;
};

export const canSeek = (scheduler: Scheduler) => typeof scheduler.num_ticks_since_checkpoint === 'number';

// Restarting the checkpoint makes Strudel's Cyclist continue from the given cycle on its next tick.
export function seek(scheduler: Scheduler, cycle: number) {
  if (!canSeek(scheduler)) return false;
  scheduler.lastBegin = cycle;
  scheduler.lastEnd = cycle;
  scheduler.num_ticks_since_checkpoint = 0;
  return true;
}
