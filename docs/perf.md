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

## After moving our code out of `packages/` (SM1)

| Track    | CPU   | Long tasks | Underruns | Late ticks |
| -------- | ----- | ---------- | --------- | ---------- |
| default  | 7.2%  | 0          | 0         | 0          |
| demo     | 12.4% | 0          | 0         | 0          |
| caverave | 14.0% | 0          | 0         | 0          |
| flatrave | 16.2% | 0          | 0         | 0          |

Load: 89 / 107 / 130 ms, 4392 KB. Same as baseline within noise (repeat runs vary by about ±1 point of CPU).

## Song map panel (SM4)

| Track    | CPU, map closed | CPU, map open | Long tasks | Underruns | Late ticks |
| -------- | --------------- | ------------- | ---------- | --------- | ---------- |
| default  | 7.9%            | 8.1%          | 0          | 0         | 0          |
| demo     | 12.9%           | 13.5%         | 0          | 0         | 0          |
| caverave | 14.0%           | 14.5%         | 0          | 0         | 0          |
| flatrave | 15.8%           | 16.6%         | 0          | 0         | 0          |

Load: 90 / 115 / 138 ms; JS grows by 19 KB. With the map closed nothing is computed.
With it open, the map is filled in idle slices of at most 6 ms, and the playhead only repaints when it moves a whole pixel
(a first version that repainted every frame cost about 5 points of CPU).
The engine maps 256 cycles of the 5-layer demo in 84 ms in total (`website/src/songmap/songmap.test.ts`).

## Two-way editing (SM6)

Map open: default 8.3%, demo 13.7%, caverave 14.8%, flatrave 16.4% CPU; 0 long tasks, underruns or late ticks. JS +5 KB.

## Score-aware effects and phrase-quantized edits (SA1, SA2, LS1)

Both are opt-in: `.autobuild()` only runs where it is written, and quantized edits are off until chosen in the map header.
With both off: demo 12.8%, flatrave 16.0% CPU; 0 long tasks, underruns or late ticks. JS 4420 KB.
