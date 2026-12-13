# syntax=docker/dockerfile:1
# Astro-Frontend (Production, SSR via @astrojs/node standalone).
#
# Zwei Strapi-Basen zur Laufzeit (src/lib/strapi.js):
# - STRAPI_URL:        server-seitiger API-Fetch (compose-intern: http://backend:1337)
# - STRAPI_PUBLIC_URL: browserERREICHBARE Basis für Media-URLs.
# Siehe docker-compose.yml.

# ---- Build-Stufe --------------------------------------------------------
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# npm-Cache-Mount: Re-Builds mit gleichen Lockfiles überspringen den Download.
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
# SSR-Build (BUILD_MODE unset → server): Astro schreibt dist/server/entry.mjs.
RUN npm run build

# ---- Runtime-Stufe ------------------------------------------------------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

# node_modules: der Standalone-Server importiert astro/@astrojs/node zur Laufzeit.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/dist ./dist

USER node
EXPOSE 4321
CMD ["node", "./dist/server/entry.mjs"]
