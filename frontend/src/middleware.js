// Middleware (läuft nur im Server-Modus, nie bei statischen Builds):
// 1. Alte Gatsby-URLs permanent (301) umleiten.
// 2. SSR-Seiten, die sich als "not found" markieren, bekommen einen echten
//    HTTP-404-Status (wichtig für SEO).
import { LEGACY_REDIRECTS } from './lib/legacy.js';

export async function onRequest(context, next) {
  const { pathname } = new URL(context.request.url);
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

  const target = LEGACY_REDIRECTS[normalized];
  if (target) {
    return new Response(null, { status: 301, headers: { Location: target } });
  }

  const response = await next();
  if (context.locals.notFound && response.status === 200) {
    return new Response(response.body, {
      status: 404,
      statusText: 'Not Found',
      headers: response.headers,
    });
  }
  return response;
}
