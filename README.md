# Strudel AI Copilot

A fork of [Strudel](https://strudel.cc), the browser-based live-coding music environment, with an integrated AI copilot. Describe what you want in plain language, and the copilot generates or edits Strudel code, checks its own work with the real Strudel parser, and shows the changes as a diff you accept or reject.

![Strudel REPL with AI Copilot sidebar](./website/public/img/strudel-AI.png)

## How it works

The copilot is a small **coding agent**, built the way modern coding agents like Cursor work: the model runs in a loop and uses tools, instead of writing the whole song in one shot.

- **Tools, not one-shot generation.** The model can `edit_code` (exact find-and-replace), `write_code` (full rewrite), `check_code`, `list_sounds`, `lookup_functions` and `search_docs`. It keeps calling tools until it is done.
- **It checks and fixes its own work.** Every edit is checked with the real Strudel transpiler (JavaScript + mini-notation). Problems go back to the model, which fixes them before it finishes.
- **Docs straight from the code.** Function docs come from `doc.json`, which is generated from the JSDoc in `packages/` on every build, so they never drift from what exists. Sound names come from the sounds actually loaded in your browser.
- **You stay in control.** Edits land in a working copy, not in your song. When the agent finishes, you see a diff in the sidebar and in the editor, can play a preview, and accept or reject each change. Follow-up requests build on changes you have not reviewed yet.
- **Any model.** Uses the [Vercel AI SDK](https://ai-sdk.dev), so OpenAI and Anthropic models both work (set `AI_MODEL`).

Code map:

- `website/src/pages/api/agent.ts` – the API route (one per agent round).
- `website/src/agent/` – model choice, system instructions, tools, docs index.
- `website/src/repl/components/copilot/agent/` – the browser side: tool runner, working copy, diff, `useCopilotAgent` hook.

**Stack:** TypeScript · Astro (with Node adapter) · React · Vercel AI SDK

## Getting started

### Prerequisites

- **Node.js** 18+ and **pnpm**
- An **OpenAI** or **Anthropic** API key

### Setup

```bash
pnpm install
```

Create `website/.env` (see `website/.env.example`):

```
OPENAI_API_KEY=sk-...
# optional:
# AI_MODEL=openai/gpt-5.1-codex-mini      (default)
# AI_MODEL=anthropic/claude-sonnet-5-5    (needs ANTHROPIC_API_KEY)
# AI_REASONING=low                        (low | medium | high)
```

### Run

```bash
pnpm dev
```

Open **http://localhost:4321** and use the copilot sidebar. The agent API runs inside the same app, so there is no second server to start.

Production build: `pnpm build`, then `node website/dist/server/entry.mjs` (set `HOST` and `PORT` as needed). Pages stay static; only `/api/agent` runs on the server.

### Deploy

The app is one Node server, so it runs anywhere Docker runs:

```bash
docker build -t strudel-ai .
docker run -p 8080:8080 -e OPENAI_API_KEY=sk-... -e TRUSTED_PROXY_HOPS=1 strudel-ai
```

Set the same variables as in `website/.env.example` on your host. Before you put it online:

- **Rate limits are on by default**: 30 calls per minute per visitor and 2,000 calls per day in total (`RATE_LIMIT_PER_MINUTE`, `RATE_LIMIT_PER_DAY`). There is no login, so these are what protect your API key. Also set a monthly spending limit in your OpenAI or Anthropic account.
- **Behind a host's proxy** (Render, Fly.io, a load balancer), set `TRUSTED_PROXY_HOPS=1` so limits count real visitors, not the proxy.
- **Other sites can't call the API** from a browser. To allow extra domains, list them in `ALLOWED_ORIGINS`.
- Limits are kept in memory, so run **one instance**. For several instances, move the counters to Redis.

### Testing

```bash
pnpm vitest run website/src/agent website/src/repl/components/copilot
```

### Troubleshooting

- **"OPENAI_API_KEY is not set on the server"** – add it to `website/.env` and restart `pnpm dev`.
- **The copilot answers but changes nothing** – it only proposes changes; accept them in the sidebar or the editor.
- **"The code in the editor changed while the copilot was working"** – you typed while it was editing. Ask again.

> The old Python backend in `backend/` is no longer used by the app and will be removed.

---

Built as my graduation project at Masterschool (Software & AI Engineering).

Based on Strudel by uzu and contributors. Not affiliated with the Strudel project. Licensed under AGPL-3.0.
