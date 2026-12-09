# Performance

Measured with `pnpm build && pnpm perf` on a production build in headless Chromium (M-series Mac, Node 22).
Load numbers are medians of 5 cold loads. Each track plays for 6 s to warm up, then 20 s are measured.

- **CPU**: main-thread busy time while playing, as a share of one core.
- **Underruns**: audio render underruns reported by `AudioContext.playbackStats` (real dropouts).
- **Late ticks**: scheduler ticks Strudel skipped because they came too late.
- **Long tasks**: main-thread tasks over 50 ms.

Tracks: `default` (the starter pattern), `demo` (the 5-layer song in `tools/perf/tracks.mjs`), `caverave` and `flatrave` from `website/src/repl/tunes.mjs`.

## Baseline (main, 44a857bc)

| Load            | DOMContentLoaded | load   | editor ready | JS transferred |
| --------------- | ---------------- | ------ | ------------ | -------------- |
| no throttling   | 87 ms            | 105 ms | 128 ms       | 4392 KB        |
| 4x CPU throttle | 244 ms           | 305 ms | 454 ms       | 4392 KB        |

| Track    | CPU   | Script | Long tasks | Underruns | Late ticks |
| -------- | ----- | ------ | ---------- | --------- | ---------- |
| default  | 7.3%  | 1.6%   | 0          | 0         | 0          |
| demo     | 12.5% | 5.3%   | 0          | 0         | 0          |
| caverave | 13.6% | 6.4%   | 0          | 0         | 0          |
| flatrave | 15.6% | 7.8%   | 0          | 0         | 0          |

With a 4x CPU throttle all four tracks also played with 0 long tasks, 0 underruns and 0 late ticks.
(CDP reports CPU time unscaled under throttling, so only the unthrottled CPU column is comparable.)

## Song map branch

CPU while playing (repeat runs vary by about ±1 point). Every run had 0 long tasks, 0 underruns and 0 late ticks.

| Track    | Baseline | Map closed | Map open |
| -------- | -------- | ---------- | -------- |
| default  | 7.3%     | 7.9%       | 8.3%     |
| demo     | 12.5%    | 12.8%      | 13.7%    |
| caverave | 13.6%    | 14.0%      | 14.8%    |
| flatrave | 15.6%    | 16.0%      | 16.4%    |

- JS grows from 4392 KB to 4420 KB. Load times stay within noise (90 / 115 / 138 ms).
- With the map closed nothing is computed. With it open, cells are filled in idle slices of at most 6 ms.
- The playhead repaints only when it moves a whole pixel. Repainting every frame cost about 5 points of CPU.
- 256 cycles of the 5-layer demo map in 84 ms in total (`website/src/songmap/songmap.test.ts`).
- `.autobuild()` and quantized edits cost nothing until used.
