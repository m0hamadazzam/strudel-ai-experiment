# Production image: the static site plus the AI route (/api/agent) in one small
# Node server. Build:  docker build -t strudel-ai .
# Run:    docker run -p 8080:8080 -e OPENAI_API_KEY=sk-... strudel-ai
# Settings are environment variables; see .env.example.

# ---- Build stage: install everything, build the site, keep only what runs ----
FROM node:22-slim AS build
RUN npm install --global pnpm@10
WORKDIR /app

# Install dependencies first so this layer is cached when only source changes.
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/ ./packages/
COPY examples/ ./examples/
COPY tools/ ./tools/
COPY website/package.json ./website/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

# Copy the website package with only its production dependencies, plus the build.
RUN pnpm --filter @strudel/website deploy --prod --legacy /out \
 && cp -r website/dist /out/dist

# ---- Runtime stage: Node and the built app, nothing else ----
FROM node:22-slim
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server/entry.mjs"]
