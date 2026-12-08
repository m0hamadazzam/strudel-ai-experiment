# Contributing

Strudel AI is built on [Strudel](https://codeberg.org/uzu/strudel). Changes to the Strudel engine itself belong upstream; this repo is for the copilot and the app around it.

## Setup

```bash
corepack enable
pnpm install
git config core.hooksPath .githooks
pnpm dev
```

The hooks path turns on the pre-push hook, which runs `pnpm check`.

## Checks

```bash
pnpm check
```

Runs formatting, lint, typecheck and tests in about 10 seconds. A browser smoke test of the copilot runs separately:

```bash
pnpm exec playwright install chromium   # once
pnpm check:e2e
```

CI runs both, plus `pnpm build`, on every push.

## Where things live

| Path | What |
| -------------------------------------- | ---------------------------------------------------------------- |
| `website/src/pages/api/agent.ts`       | The agent API route                                              |
| `website/src/agent/`                   | Server side: model, instructions, tools, docs index, rate limits |
| `website/src/repl/components/copilot/` | Browser side: `ui/` sidebar, `agent/` loop, `check/` code checker |
| `packages/codemirror/patchReview/`     | Inline diff review in the editor                                 |

## Code style

- Small files with one job. Lint enforces at most 200 lines per file and 60 per function.
- TypeScript for new code.
- No dead code, unused exports or commented-out code.
- Comments explain why, not what, and stay short. Most code needs none.
- Prettier decides formatting.

## Commits

- One logical change per commit.
- Short imperative subject, for example `Add rate limits to the agent route`.
- Explain the reason in the body when it is not obvious.
