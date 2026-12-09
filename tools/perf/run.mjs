// Measures page load, main-thread CPU while playing and audio dropouts on a production build.
// Usage: pnpm build && pnpm perf [--runs 5] [--seconds 20] [--throttle 4] [--songmap]
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { tracks } from './tracks.mjs';

const { values: args } = parseArgs({
  options: {
    runs: { type: 'string', default: '5' },
    seconds: { type: 'string', default: '20' },
    port: { type: 'string', default: '4400' },
    throttle: { type: 'string', default: '1' },
    songmap: { type: 'boolean', default: false },
    only: { type: 'string' },
  },
});

const base = `http://localhost:${args.port}/`;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const round = (x, d = 0) => Number(x.toFixed(d));

async function startServer() {
  const server = spawn('node', ['website/dist/server/entry.mjs'], {
    env: { ...process.env, PORT: args.port, HOST: '127.0.0.1' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    const up = await fetch(base).then(
      (res) => res.ok,
      () => false,
    );
    if (up) return server;
    await new Promise((r) => setTimeout(r, 100));
  }
  server.kill();
  throw new Error('server did not start; run pnpm build first');
}

async function openPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    const Native = window.AudioContext;
    window.AudioContext = class extends Native {
      constructor(...a) {
        super(...a);
        (window.__audioContexts ??= []).push(this);
      }
    };
  });
  if (args.songmap) {
    await context.addInitScript(() => localStorage.setItem('strudel-songmap-open', 'true'));
  }
  const page = await context.newPage();
  if (args.throttle !== '1') {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(args.throttle) });
  }
  const started = Date.now();
  await page.goto(base);
  await page.waitForFunction(() => window.strudelMirror?.code && !window.strudelMirror.code.startsWith('// LOADING'));
  const editorReady = Date.now() - started;
  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const scripts = performance
      .getEntriesByType('resource')
      .filter((r) => r.initiatorType === 'script' || r.name.endsWith('.js'));
    return {
      domContentLoaded: nav.domContentLoadedEventEnd,
      load: nav.loadEventEnd,
      scriptKB: scripts.reduce((sum, r) => sum + r.transferSize, 0) / 1024,
    };
  });
  return { page, context, load: { ...timing, editorReady } };
}

async function measureLoad(browser) {
  const runs = [];
  for (let i = 0; i < Number(args.runs); i++) {
    const { context, load } = await openPage(browser);
    runs.push(load);
    await context.close();
  }
  const pick = (key, d = 0) => round(median(runs.map((r) => r[key])), d);
  return {
    domContentLoaded: pick('domContentLoaded'),
    load: pick('load'),
    editorReady: pick('editorReady'),
    scriptKB: pick('scriptKB'),
  };
}

const underruns = (page) =>
  page.evaluate(() =>
    (window.__audioContexts ?? []).reduce((sum, c) => sum + (c.playbackStats?.underrunEvents ?? 0), 0),
  );

async function play(page, code) {
  await page.locator('.cm-content').click();
  await page.evaluate(async (song) => {
    window.__longTasks = [];
    new PerformanceObserver((list) => window.__longTasks.push(...list.getEntries().map((e) => e.duration))).observe({
      type: 'longtask',
    });
    window.strudelMirror.setCode(song);
    await window.strudelMirror.evaluate();
  }, code);
  await page.waitForTimeout(6000);
}

async function sample(page, context) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics = async () =>
    Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const dropouts = await underruns(page);
  await page.evaluate(() => (window.__longTasks = []));
  const before = await metrics();
  await page.waitForTimeout(Number(args.seconds) * 1000);
  const after = await metrics();
  const wall = after.Timestamp - before.Timestamp;
  const share = (key) => round((100 * (after[key] - before[key])) / wall, 1);
  return {
    cpuPct: share('TaskDuration'),
    scriptPct: share('ScriptDuration'),
    underruns: (await underruns(page)) - dropouts,
  };
}

async function measureTrack(browser, name, code) {
  const { page, context } = await openPage(browser);
  const log = { late: 0, errors: 0 };
  page.on('console', (msg) => {
    if (msg.text().includes('too late')) log.late++;
    if (msg.type() === 'error') log.errors++;
  });
  await play(page, code);
  log.late = 0;
  const usage = await sample(page, context);
  const result = await page.evaluate(() => ({
    playing: window.strudelMirror.repl.scheduler.started,
    longTasks: window.__longTasks.length,
    worstTaskMs: Math.max(0, ...window.__longTasks),
  }));
  await context.close();
  return {
    track: name,
    ...result,
    worstTaskMs: round(result.worstTaskMs),
    ...usage,
    lateTicks: log.late,
    errors: log.errors,
  };
}

const server = await startServer();
const browser = await chromium.launch({
  args: ['--autoplay-policy=no-user-gesture-required', '--enable-blink-features=AudioContextPlaybackStats'],
});
try {
  const load = await measureLoad(browser);
  console.log('load (median ms)', load);
  const rows = [];
  for (const [name, code] of Object.entries(tracks)) {
    if (args.only && !args.only.split(',').includes(name)) continue;
    rows.push(await measureTrack(browser, name, code));
  }
  console.table(rows);
  console.log(JSON.stringify({ load, tracks: rows }));
} finally {
  await browser.close();
  server.kill();
}
