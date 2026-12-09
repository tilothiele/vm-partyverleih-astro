#!/usr/bin/env node
// Statischer Deploy der Site auf den Webserver.
//
// Entspricht der alten Gatsby deploy.js (SSH-Agent-Auth, Ziel
// 194.164.54.189:/var/www/vm-partyverleih.de), nutzt aber rsync/scp
// statt node-scp — kein Extra-NPM-Paket nötig, SSH-Agent wird automatisch
// verwendet, wenn SSH_AUTH_SOCK gesetzt ist.
//
// Aufruf:  npm run deploy   (buildt vorher automatisch mit BUILD_MODE=static)
//
// Konfiguration über Umgebungsvariablen:
//   DEPLOY_HOST    (Default 194.164.54.189)
//   DEPLOY_USER    (Default ansible)
//   DEPLOY_TARGET  (Default /var/www/vm-partyverleih.de)
//   DEPLOY_DELETE=1  → rsync --delete (entfernt veraltete Dateien remotely)

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
// Statischer Build (output: static, ohne Adapter) schreibt nach dist/
const DIST = resolve(ROOT, 'dist');

const HOST = process.env.DEPLOY_HOST || '194.164.54.189';
const USER = process.env.DEPLOY_USER || 'ansible';
const TARGET = process.env.DEPLOY_TARGET || '/var/www/vm-partyverleih.de';

if (!existsSync(resolve(DIST, 'index.html'))) {
  console.error(
    `${DIST} fehlt oder ist leer.\n` +
      'Bitte zuerst statisch bauen:  npm run build:static\n' +
      '(oder einfach "npm run deploy" verwenden — das buildt selbst.)'
  );
  process.exit(1);
}

const dest = `${USER}@${HOST}`;

function run(cmd, args) {
  console.log(`> ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, { stdio: 'inherit' });
}

const rsyncArgs = ['-az'];
if (process.env.DEPLOY_DELETE === '1') rsyncArgs.push('--delete');
rsyncArgs.push(`${DIST}/`, `${dest}:${TARGET}/`);

try {
  run('rsync', rsyncArgs);
} catch (err) {
  console.warn(`rsync fehlgeschlagen (${err.message}) — Fallback: scp`);
  try {
    execFileSync(`ssh ${dest} mkdir -p ${TARGET}`, { stdio: 'inherit' });
  } catch {
    // mkdir kann scheitern, wenn der Pfad existiert oder nicht angelegt werden darf
  }
  execFileSync(`scp -r ${DIST}/* ${dest}:${TARGET}/`, {
    stdio: 'inherit',
    shell: '/bin/bash',
  });
}

console.log('\nDeploy fertig.');
