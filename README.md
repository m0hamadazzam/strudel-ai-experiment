# Strudel AI

[![CI](https://github.com/m0hamadazzam/strudel-ai-experiment/actions/workflows/ci.yml/badge.svg)](https://github.com/m0hamadazzam/strudel-ai-experiment/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
![Node 22](https://img.shields.io/badge/node-22-green.svg)
[![Built on Strudel](https://img.shields.io/badge/built%20on-Strudel-ff69b4.svg)](https://strudel.cc)

Live-code music in the browser and describe changes in plain words. A coding agent edits your [Strudel](https://strudel.cc) pattern, checks its own code with the real Strudel parser, and shows every change as a diff you accept or reject.

![Asking the copilot for a techno groove and accepting the change](.github/media/demo.gif)

## Quick start

You need Node 22 with Corepack enabled (`corepack enable`) and an OpenAI or Anthropic API key.

```bash
pnpm install
cp website/.env.example website/.env   # then add your API key
pnpm dev
```

Open http://localhost:4321 and press <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>I</kbd> to talk to the copilot.

## How it works

The copilot is an agent loop, not a one-shot generator. The model calls tools until the code is right, and nothing reaches your song until you accept it.

```mermaid
flowchart LR
  you([You]) -->|prompt + code| api["/api/agent"]
  api <-->|docs tools| docs[(Strudel docs)]
  api -->|tool calls| browser[Browser]
  browser -->|edit · check · list sounds| copy[Working copy]
  copy -->|results| api
  copy -->|diff| review{Review}
  review -->|accept| editor[Editor]
```

- **Tools.** `edit_code`, `write_code`, `check_code` and `list_sounds` run in your browser, so they see your real code and loaded sounds. `lookup_functions` and `search_docs` run on the server.
- **Self-checking.** Every edit goes through the Strudel transpiler and mini-notation parser. Errors go back to the model, which fixes them before it answers.
- **Docs from source.** Function docs come from the JSDoc in `packages/`, so they always match the code you run.
- **You decide.** Changes appear inline in the editor and in the sidebar. Play a preview, then accept or reject each change. Follow-ups build on changes you have not reviewed yet.

## Configuration

All settings live in `website/.env`. See [`website/.env.example`](website/.env.example) for the full list.

| Variable                     | Default                      | What it does                            |
| ---------------------------- | ---------------------------- | --------------------------------------- |
| `ANTHROPIC_API_KEY`          |                              | Key for Anthropic models                |
| `OPENAI_API_KEY`             |                              | Key for OpenAI models                   |
| `AI_MODEL`                   | `anthropic/claude-haiku-5-5` | Model as `provider/model-id`            |
| `AI_REASONING`               | `low`                        | `low`, `medium` or `high`               |
| `DAILY_BUDGET_USD`           | `0.50`                       | AI spend per day before the copilot pauses |
| `RATE_LIMIT_PER_MINUTE`      | `10`                         | Calls per minute from one visitor       |
| `RATE_LIMIT_PER_VISITOR_DAY` | `60`                         | Calls per day from one visitor          |
| `RATE_LIMIT_PER_DAY`         | `300`                        | Calls per day for the whole server      |
| `ALLOWED_ORIGINS`            | same site                    | Extra sites allowed to call the API     |
| `TRUSTED_PROXY_HOPS`         | `0`                          | Set to `1` behind a host's proxy        |
| `SENTRY_DSN`                 | off                          | Send server errors to Sentry            |

## Docker

The app is one small Node server: static pages plus the `/api/agent` route.

```bash
docker build -t strudel-ai .
docker run -p 8080:8080 -e ANTHROPIC_API_KEY=sk-ant-... strudel-ai
```

There is no login, so the daily budget and rate limits protect your key. Also set a spending limit with your AI provider: the in-app limits are kept in memory, so they reset on restart. Run one instance.

`render.yaml` deploys the same image to Render. Set the API key in the Render dashboard, never in the repo.

## Development

```bash
pnpm check       # format, lint, typecheck and unit tests
pnpm check:e2e   # browser smoke test of the copilot
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the project layout and code style.

## Credits

Built on [Strudel](https://codeberg.org/uzu/strudel) by uzu and contributors, a JavaScript port of [TidalCycles](https://tidalcycles.org). This fork is not affiliated with the Strudel project. Built as my graduation project at Masterschool (Software & AI Engineering).

Licensed under [AGPL-3.0](LICENSE), like Strudel.
