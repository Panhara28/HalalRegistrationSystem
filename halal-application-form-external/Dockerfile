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

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update   && apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core   && rm -rf /var/lib/apt/lists/*
# Standalone output: server.js plus only the node_modules it uses (next.config.ts
# is already compiled in, so the next-intl plugin / SWC aren't needed at runtime).
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY docker-entrypoint.sh ./
# HALAL_API_ORIGIN is read at request time by src/proxy.ts, not baked in
# here — next.config.ts's rewrites() only runs once at build time, so it
# can't see a runtime env var. .next/ read-only -> cache to tmpfs.
RUN chmod +x ./docker-entrypoint.sh && rm -rf .next/cache && ln -sfn /tmp/next-cache .next/cache
# Run as the unprivileged user that ships with the node image.
USER node
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
