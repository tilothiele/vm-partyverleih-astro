#!/usr/bin/env node
// Postinstall-Patch für strapi-plugin-webp-converter.
//
// Das Plugin (v1.0.4) prüft ctx.url === '/upload' — der Upload-Endpunkt
// heißt in Strapi 5 aber /api/upload, deshalb greift die Konvertierung
// nie. Der Patch erweitert die Prüfung auf beide Pfade. Läuft nach jedem
// npm install (postinstall) und ist idempotent.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let entry;
try {
  // Das exports-Feld des Plugins lässt nur ./package.json und ./strapi-server
  // zu — darübler den Eintrag ermitteln und den Pfad selbst bauen.
  const pkgPath = require.resolve('strapi-plugin-webp-converter/package.json');
  entry = path.join(path.dirname(pkgPath), 'dist', 'server', 'index.js');
} catch {
  console.log('[patch-webp-plugin] Plugin nicht installiert — übersprungen.');
  process.exit(0);
}

const OLD = 'ctx.url === "/upload" && ctx.method';
const NEW = '(ctx.url === "/upload" || ctx.url === "/api/upload") && ctx.method';

const src = readFileSync(entry, 'utf8');
if (src.includes(NEW)) {
  console.log('[patch-webp-plugin] bereits gepatcht.');
  process.exit(0);
}
if (!src.includes(OLD)) {
  console.warn('[patch-webp-plugin] Muster nicht gefunden — Plugin-Version geändert? Patch aussetzen und Quelle prüfen.');
  process.exit(0);
}
writeFileSync(entry, src.replace(OLD, NEW));
console.log('[patch-webp-plugin] Upload-Pfad-Patch angewendet (/api/upload).');
