# syntax=docker/dockerfile:1
# Strapi-Backend (Production). Zwei Stufen: Build (npm ci + strapi build)
# und Runtime (nur gebaute Artefakte, non-root). better-sqlite3 braucht
# Glibc — deshalb bookworm-slim, kein alpine.
#
# WICHTIG: Der Container liefert eine LEERE Website aus — es wird nirgends
# geseedet. Der erste Admin wird beim Start angelegt, falls ADMIN_EMAIL /
# ADMIN_PASSWORD gesetzt sind (scripts/bootstrap-admin.mjs).

# ---- Build-Stufe --------------------------------------------------------
FROM node:22-bookworm-slim AS build
WORKDIR /opt/app
# strapi build lädt die Konfiguration; Dummy-Secrets genügen zum Bauen.
ENV NODE_ENV=development \
    APP_KEYS=build-only-key-1,build-only-key-2 \
    ADMIN_JWT_SECRET=build-only \
    JWT_SECRET=build-only \
    API_TOKEN_SALT=build-only \
    TRANSFER_TOKEN_SALT=build-only \
    ENCRYPTION_KEY=build-only
# --chown statt chown -R: Setzt die Eigentümer schon beim Entpacken,
# ohne einen zusätzlichen Volumen-Durchlauf durch node_modules.
COPY --chown=node:node package.json package-lock.json ./
# Das Patch-Skript MUSS vor npm ci im Image liegen: postinstall läuft
# während npm ci und patcht genau dieses frische node_modules.
COPY --chown=node:node scripts/patch-webp-plugin.mjs ./scripts/patch-webp-plugin.mjs
# npm-Cache-Mount: Re-Builds mit gleichen Lockfiles brauchen kein npm ci mehr.
RUN --mount=type=cache,target=/root/.npm npm ci
COPY --chown=node:node . .
RUN npm run build

# ---- Runtime-Stufe ------------------------------------------------------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /opt/app

# Volles node_modules: strapi start braucht Laufzeit-Abhängigkeiten
# (better-sqlite3 nativ, Plugins), src/ lädt die Content-Type-Schemas
# und den Servercode (Strapi 5 hat kein separates Server-Dist).
COPY --chown=node:node --from=build /opt/app/node_modules ./node_modules
COPY --chown=node:node --from=build /opt/app/package.json ./package.json
COPY --chown=node:node --from=build /opt/app/build ./build
COPY --chown=node:node --from=build /opt/app/config ./config
COPY --chown=node:node --from=build /opt/app/src ./src
COPY --chown=node:node --from=build /opt/app/public ./public
# Nur der Admin-Bootstrap reingehen lassen — kein Seed-Skript ins Image.
COPY --chown=node:node --from=build /opt/app/scripts/bootstrap-admin.mjs ./scripts/bootstrap-admin.mjs
COPY docker-entrypoint.sh /entrypoint.sh

# SQLite-DB (.tmp) und Uploads liegen auf Volumes (siehe docker-compose.yml).
# /opt/app selbst muss node gehören (ohne -R = instant): Strapi legt dort
# zur Laufzeit database/migrations an.
RUN chmod +x /entrypoint.sh \
    && mkdir -p /opt/app/.tmp /opt/app/public/uploads \
    && chown node:node /opt/app /opt/app/.tmp /opt/app/public/uploads
USER node

EXPOSE 1337
ENTRYPOINT ["/entrypoint.sh"]
