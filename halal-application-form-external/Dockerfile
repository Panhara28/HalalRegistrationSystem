# syntax=docker/dockerfile:1
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-slim AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
  && apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core \
  && rm -rf /var/lib/apt/lists/*
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/messages ./messages
COPY --from=build /app/src/i18n ./src/i18n
COPY --from=build /app/next.config.ts /app/i18n.config.ts /app/tsconfig.json ./
COPY package.json docker-entrypoint.sh ./
# HALAL_API_ORIGIN is read at request time by src/proxy.ts, not baked in
# here — next.config.ts's rewrites() only runs once at build time, so it
# can't see a runtime env var. .next/ read-only -> cache to tmpfs.
RUN chmod +x ./docker-entrypoint.sh && rm -rf .next/cache && ln -sfn /tmp/next-cache .next/cache
# Run as the unprivileged user that ships with the node image.
USER node
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
