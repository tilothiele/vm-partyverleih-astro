#!/bin/sh
# Startet Strapi (Production) und legt — nur wenn die Env-Credentials gesetzt
# sind und die DB noch keinen Admin hat — den ersten Super-Admin an.
# Kein Seed: Die Website bleibt leer, Inhalte kommen aus dem Admin-Panel.
set -e

if [ -n "${ADMIN_EMAIL:-}" ] && [ -n "${ADMIN_PASSWORD:-}" ]; then
  node /opt/app/scripts/bootstrap-admin.mjs &
fi

exec node /opt/app/node_modules/@strapi/strapi/bin/strapi.js start
