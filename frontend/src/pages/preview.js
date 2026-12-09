// Endpoint für die Strapi-Vorschau (Drafts).
//
// Ablauf:
// 1. Im Strapi-Admin erzeugt der Preview-Handler (backend/src/index.js) eine
//    URL der Form  /preview?secret=…&slug=…&status=draft
// 2. Dieser Endpoint prüft das Secret (timing-sicher), setzt das Cookie
//    `vm_preview` und leitet auf die jeweilige Seite weiter.
// 3. Seiten im Server-Modus laden bei gesetztem Cookie status=draft aus der
//    Content-API und zeigen das Vorschau-Banner.
// 4. /preview?exit=1 löscht das Cookie wieder.
//
// Läuft nur im Server-Modus — bei statischem Builds gibt es keinen
// Request-Server, Draft-Vorschau daher dort nicht möglich.

import { timingSafeEqual } from 'node:crypto';

const expectedSecret = import.meta.env.PREVIEW_SECRET || process.env.PREVIEW_SECRET || '';

const COOKIE = 'vm_preview';
const COOKIE_BASE = 'Path=/; HttpOnly; SameSite=Lax';

function secretMatches(provided) {
  const a = Buffer.from(provided || '');
  const b = Buffer.from(expectedSecret || '');
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function GET({ url }) {
  // Vorschau beenden (Link im Vorschau-Banner).
  if (url.searchParams.has('exit')) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: '/',
        'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
      },
    });
  }

  if (!secretMatches(url.searchParams.get('secret'))) {
    return new Response('Forbidden', {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const slug = (url.searchParams.get('slug') || '').replace(/^\/+/, '');
  const status = url.searchParams.get('status') || 'draft';
  const target = !slug || slug === 'startseite' ? '/' : `/${slug}`;

  const headers = new Headers({ Location: target });
  // Nur für Draft-Vorschau das Cookie setzen; bei status=published
  // wird der veröffentlichte Stand ohnehin normal angezeigt.
  if (status === 'draft') {
    headers.append('Set-Cookie', `${COOKIE}=1; ${COOKIE_BASE}; Max-Age=86400`);
  }
  return new Response(null, { status: 302, headers });
}

