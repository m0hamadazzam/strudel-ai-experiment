# Strudel packages

`packages/` is a copy of upstream Strudel and stays byte-for-byte equal to it.
Our own code lives outside it: the copilot in `website/src/repl/components/copilot/`
(including the review hunks that used to be patched into `@strudel/codemirror`),
and the editor additions in `website/src/repl/mirror.mjs`, which extends `StrudelMirror`.
So `git diff upstream/main -- packages` is empty and an upstream merge never conflicts with our work.

## Why the website still uses the workspace copies

The plan was to depend on pinned `@strudel/*` versions from npm. On 2026-12-08 the published
versions lag upstream `main`, so switching would drop fixes we already ship
(smooth LFO modulation, blue noise, the inline widget fix, the `@strudel/pattern` split) and
would mix two copies of `@strudel/core`, which breaks `register()` and pattern identity:

| Package                                                                                   | npm vs workspace                                       |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| core, pattern, mini, transpiler, tonal, webaudio, superdough, codemirror, draw, soundfonts | differ: upstream `main` is ahead of the last release   |
| csound, gamepad, hydra, kabelsalat, mondo, motion, mqtt, xen                              | same, but they depend on `@strudel/core` (see above)   |
| dough, desktopbridge, tidal (hs2js)                                                       | private, not published                                 |

## Switching later

Run `pnpm strudel:npm`. It packs each published version and compares it with the workspace source.
Once every package the website uses reports `same as npm`, replace `workspace:*` with those
versions in `website/package.json` and upgrades become a version bump.
