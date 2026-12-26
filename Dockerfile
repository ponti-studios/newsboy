# syntax=docker/dockerfile:1.10

ARG NODE_VERSION=26.15.1-bookworm-slim

FROM node:${NODE_VERSION} AS base

WORKDIR /app
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true
# Node 25 and later no longer ship Corepack.
RUN npm install --global corepack@0.37.0 && corepack enable

FROM base AS build

ARG NEWSBOY_APP_URL
ENV NEWSBOY_APP_URL=$NEWSBOY_APP_URL

COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
RUN --mount=type=secret,id=NODE_AUTH_TOKEN,required=true \
    npmrc=/tmp/newsboy-npmrc && \
    trap 'rm -f "$npmrc"' EXIT && \
    printf '@ponti-studios:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=%s\n' \
      "$(cat /run/secrets/NODE_AUTH_TOKEN)" > "$npmrc" && \
    NPM_CONFIG_USERCONFIG="$npmrc" pnpm install --frozen-lockfile --config.minimum-release-age=0
COPY . .
RUN --mount=type=secret,id=NODE_AUTH_TOKEN,required=true \
    npmrc=/tmp/newsboy-npmrc && \
    trap 'rm -f "$npmrc"' EXIT && \
    printf '@ponti-studios:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=%s\n' \
      "$(cat /run/secrets/NODE_AUTH_TOKEN)" > "$npmrc" && \
    NPM_CONFIG_USERCONFIG="$npmrc" pnpm build && \
    NPM_CONFIG_USERCONFIG="$npmrc" pnpm prune --prod

FROM node:${NODE_VERSION} AS runner

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates curl && \
    rm -rf /var/lib/apt/lists/* && \
    groupadd --system --gid 1001 app && \
    useradd --system --uid 1001 --gid app --home-dir /app --shell /usr/sbin/nologin app

COPY --from=build --chown=app:app /app/node_modules ./node_modules
COPY --from=build --chown=app:app /app/package.json ./package.json
COPY --from=build --chown=app:app /app/build ./build
COPY --from=build --chown=app:app /app/src/data ./data
COPY --from=build --chown=app:app /app/scripts ./scripts
COPY --from=build --chown=app:app /app/migrations ./migrations
COPY --from=build --chown=app:app /app/src/prompts ./src/prompts

USER app
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f -s -m 2 http://localhost:${PORT}/healthz || exit 1

CMD ["./node_modules/.bin/react-router-serve", "./build/server/index.js"]
