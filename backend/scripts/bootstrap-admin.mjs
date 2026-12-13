#!/usr/bin/env node
// Bootstraps the first Strapi admin in a fresh production DB.
//
// A fresh Strapi 5 database has NO admin until someone registers one; the
// container entrypoint runs this in the background when ADMIN_EMAIL and
// ADMIN_PASSWORD are set. It is a no-op once an admin exists — it never
// touches content (the site stays empty on purpose: no seed anywhere).

const BASE = process.env.STRAPI_URL || `http://127.0.0.1:${process.env.PORT || 1337}`;
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;

async function waitUp(timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(`${BASE}/_health`);
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  return false;
}

if (!(await waitUp())) {
  console.error('[bootstrap-admin] Strapi did not come up — giving up.');
  process.exit(0);
}

try {
  const res = await fetch(`${BASE}/admin/register-admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, firstname: 'Admin', lastname: '' }),
  });
  if (res.ok) {
    console.log(`[bootstrap-admin] admin created: ${email}`);
  } else {
    // 4xx = Already registered (oder Registration deaktiviert) — ruhig.
    const body = await res.text().catch(() => '');
    console.log(`[bootstrap-admin] no admin created (HTTP ${res.status}) ${body.slice(0, 160)}`);
  }
} catch (err) {
  console.error('[bootstrap-admin]', err.message);
}
process.exit(0);
