// Strapi Content-API client for the Astro frontend.
//
// Specials of this Strapi v5 setup (verified empirically):
// - richtext attributes arrive as JSON *strings* → parseRichText()
// - dynamic zones are only returned with `populate=sections`
// - media inside components needs the nested populate syntax:
//   populate[sections][on][shared.hero][populate][image][populate]=*
// - `status=draft` works even for the public role (used by the preview cookie)

// Runtime-Env hat Vorrang (Docker/Prod), sonst Build-Zeit-Env (import.meta.env).
// Zwei Basen, weil Docker die beiden Adressen spaltet:
// - STRAPI_URL:        server-seitiger API-Fetch (im Container: http://backend:1337)
// - STRAPI_PUBLIC_URL: browserERreichbar für Media-URLs (z.B. http://localhost:1337);
//                     fehlt sie, gilt STRAPI_URL.
const clean = (s) => s.replace(/\/+$/, '');
const STRAPI_URL = clean(
  (typeof process !== 'undefined' && process.env && process.env.STRAPI_URL) ||
  import.meta.env.STRAPI_URL ||
  'http://localhost:1337'
);
const STRAPI_PUBLIC_URL = clean(
  (typeof process !== 'undefined' && process.env && process.env.STRAPI_PUBLIC_URL) ||
  import.meta.env.STRAPI_PUBLIC_URL ||
  STRAPI_URL
);

export { STRAPI_URL, STRAPI_PUBLIC_URL };

/** Resolve a Strapi file attribute (object | string url | null) to an absolute URL. */
export function mediaUrl(file) {
  if (!file) return null;
  const u = typeof file === 'string' ? file : file.url;
  if (!u) return null;
  return u.startsWith('http') ? u : STRAPI_PUBLIC_URL + u;
}

/** Rich text can arrive as a JSON string or already-parsed array. */
export function parseRichText(content) {
  if (!content) return [];
  if (Array.isArray(content)) return content;
  try {
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function api(path, params = {}) {
  const url = new URL(STRAPI_URL + '/api' + path);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, value);
  }
  const res = await fetch(url);
  // 404 heißt auf einer frischen/leeren Strapi-DB einfach "noch kein Inhalt"
  // (z.B. das Singleton site-setting) — kein Fehler, sondern leer.
  if (res.status === 404) return { data: null };
  if (!res.ok) {
    throw new Error(`Strapi ${res.status} ${url.pathname}${url.search ? '?' + url.search : ''}: ${(await res.text()).slice(0, 200)}`);
  }
  return res.json();
}

// Populate für die Dynamic Zone.
//
// ACHTUNG (Strapi 5.66, empirisch verifiziert): Für Dynamic Zones gilt
// populate[sections]=* als UNGÜLTIG (400), und `populate=sections`
// kombiniert mit on-Fragmenten führt zu einem Parser-Bug (nur eine Section
// zurück). Das einzig verlässliche Muster ist ein on-Fragment PRO
// Component-Typ — die on-Fragmente wirken dabei gleichzeitig als Filter:
// Nur Typen mit on-Fragment werden zurückgegeben. Deshalb muss hier JEDE
// Section, die das Frontend rendern soll, aufgeführt sein (see below).
// Medien-Typen brauchen die tiefe Form …[populate][feld][populate]=*,
// übrige Typen die flache Form …[populate]=*. Nie beide Formen mischen!
const SECTION_TYPES = [
  'shared.hero',
  'shared.rich-text',
  'shared.image-gallery',
  'shared.image-carousel',
  'shared.quote',
  'shared.contact',
  'shared.partner-links',
];

// Component-Typen mit verschachtelten Medien-/Relations-Feldern, die tief
// gepopulate werden müssen (Pfade mit '.' = verschachtelt).
const SECTION_MEDIA_FIELDS = {
  'shared.hero': ['image'],
  'shared.image-gallery': ['items'],
  'shared.image-carousel': ['items'],
  'shared.quote': ['image'],
};

function sectionPopulateParams() {
  const params = {};
  for (const type of SECTION_TYPES) {
    const mediaFields = SECTION_MEDIA_FIELDS[type];
    if (mediaFields) {
      for (const field of mediaFields) {
        params[`populate[sections][on][${type}][populate][${field}][populate]`] = '*';
      }
    } else {
      params[`populate[sections][on][${type}][populate]`] = '*';
    }
  }
  return params;
}

/** Fetch all published pages (list level, no sections). */
export async function listPages({ draft = false } = {}) {
  const params = {
    'pagination[limit]': '100',
    'sort': 'slug:asc',
    'fields[0]': 'title',
    'fields[1]': 'slug',
    'fields[2]': 'metaTitle',
    'fields[3]': 'metaDescription',
    'fields[4]': 'description',
  };
  if (draft) params['status'] = 'draft';
  const json = await api('/pages', params);
  return json.data || [];
}

/** Fetch a single page by slug, including its sections and section media. */
export async function getPageBySlug(slug, { draft = false } = {}) {
  const params = {
    'filters[slug][$eq]': slug,
    ...sectionPopulateParams(),
  };
  if (draft) params['status'] = 'draft';
  const json = await api('/pages', params);
  return (json.data && json.data[0]) || null;
}

/** Fetch the global site settings incl. menu links (with their target pages). */
export async function getSiteSettings({ draft = false } = {}) {
  const params = {
    'populate[menuLinks][populate][page][fields][0]': 'title',
    'populate[menuLinks][populate][page][fields][1]': 'slug',
    'populate[logo][populate]': '*',
  };
  if (draft) params['status'] = 'draft';
  const json = await api('/site-setting', params);
  return json.data || null;
}
