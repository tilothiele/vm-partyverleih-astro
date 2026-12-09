# Vier & Marschländer Partyverleih — Website

Migration der alten Gatsby-Site auf eine moderne Schichtstruktur:

```
backend/    Strapi 5 (CMS, SQLite)  –  http://localhost:1337
frontend/   Astro 5 (SSR + statischer Build)  –  http://localhost:4321
gatsby/      alte Gatsby-Site (archiviert, inkl. eigener Git-Historie)
```

## Voraussetzungen

Node.js 22 (das System-Node 15 funktioniert nicht — Strapi braucht fetch):

```bash
export PATH="$HOME/.nvm/versions/node/v22.22.3/bin:$PATH"
```

## Backend (Strapi) starten

```bash
cd backend
npm install            # nur beim ersten Mal
npm run develop        # → http://localhost:1337
```

Zugang: Admin-Panel unter `/admin` (Zugangsdaten in `backend/.env` bzw.
beim Scaffolden vergeben). Inhalte einspielen / aktualisieren:

```bash
STRAPI_TOKEN=$(cat /tmp/opencode/vm/token.txt) STRAPI_URL=http://localhost:1337 \
  node backend/scripts/seed.mjs
```

Das Seed-Skript ist idempotent: es löscht alte Seiten, dedupliziert Medien
über den Dateinamen und legt Menü + Site-Settings neu an.

## Frontend (Astro) starten

```bash
cd frontend
npm install            # nur beim ersten Mal
npm run dev            # → http://localhost:4321  (SSR, Draft-Preview möglich)
```

Wichtige Umgebungsvariablen (`frontend/.env`):

| Variable         | Zweck                                            |
| ---------------- | ------------------------------------------------ |
| `STRAPI_URL`    | Basis-URL des Backends (Default :1337)          |
| `PREVIEW_SECRET` | Secret für die Vorschau-URLs (muss wie im Backend übereinstimmen) |

## Inhaltliche Änderungen live testen

Das Frontend lädt im Dev-Modus (`npm run dev`) bei jedem Request frisch von
Strapi — Änderungen im CMS sind sofort sichtbar, kein Rebuild nötig.

## Alte Gatsby-Site

Liegt unter `gatsby/` (eigenes Git-Repo mit Historie). Dient nur als
Quellenarchiv für Bilder/Inhalte; produktiv läuft nur noch backend+frontend.
