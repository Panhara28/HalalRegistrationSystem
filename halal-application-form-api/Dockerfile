# syntax=docker/dockerfile:1
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-slim AS build
WORKDIR /app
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
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Khmer fonts for the Halal certificate PDF (src/documents/halal-certificate.document.ts).
COPY assets ./assets
# Applied at startup by src/utils/migrate.ts.
COPY migrations ./migrations
COPY package.json migrate-mongo-config.js ./
COPY docker-entrypoint.sh ./
RUN chmod +x ./docker-entrypoint.sh
# Run as the unprivileged user that ships with the node image.
USER node
EXPOSE 4000
ENTRYPOINT ["./docker-entrypoint.sh"]
