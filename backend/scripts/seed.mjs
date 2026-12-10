#!/usr/bin/env node
/**
 * Seed script: migrate Gatsby content into Strapi.
 *
 * Reads the markdown content and images from the old Gatsby project
 * (../src/content and ../src/images) and pushes them into the running
 * Strapi backend via the Content API.
 *
 * Usage:
 *   STRAPI_URL=http://localhost:1337 \
 *   STRAPI_TOKEN=<read-only or full-access token> \
 *   node scripts/seed.mjs
 *
 * The token can be created in the admin panel under
 * Settings > API tokens (read-only is enough for this seed).
 */

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GATSBY_ROOT = path.resolve(__dirname, '..', '..', 'gatsby');

const STRAPI_URL = process.env.STRAPI_URL || 'http://localhost:1337';
const STRAPI_TOKEN = process.env.STRAPI_TOKEN || '';

if (!STRAPI_TOKEN) {
  console.error('Missing STRAPI_TOKEN. Create one under Settings > API tokens in the admin panel.');
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${STRAPI_TOKEN}`,
};

async function api(pathname, { method = 'GET', body, isForm = false } = {}) {
  const res = await fetch(`${STRAPI_URL}/api${pathname}`, {
    method,
    headers: isForm ? headers : { ...headers, 'Content-Type': 'application/json' },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${method} ${pathname} failed (${res.status}): ${text.slice(0, 400)}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

async function uploadFile(filePath) {
  const buf = await readFile(filePath);
  const form = new FormData();
  // Strapi/koa-body erwartet das Feld „files“ (nicht „files[]“)
  form.append('files', new Blob([buf]), path.basename(filePath));
  const res = await fetch(`${STRAPI_URL}/api/upload`, {
    method: 'POST',
    headers,
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Upload ${filePath} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  const json = await res.json();
  const file = Array.isArray(json) ? json[0] : json;
  return file;
}

function frontmatter(md) {
  const match = md.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { body: md };
  const meta = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    meta[key] = value;
  }
  return { meta, body: md.slice(match[0].length) };
}

// Markdown -> Strapi rich text (lexical JSON). Kept minimal on purpose:
// paragraphs, headings, lists, bold/italic/links are enough for this site.
// The result is serialized with JSON.stringify before it is sent to the
// Content-API (richtext attributes are validated as strings there).
function markdownToBlocks(md) {
  const lines = md.split('\n');
  const blocks = [];
  let listType = null;
  let listItems = [];

  const flushList = () => {
    if (listItems.length) {
      blocks.push({
        type: 'list',
        listType,
        format: null,
        children: listItems,
        direction: null,
        indent: 0,
        version: 1,
        tag: listType === 'number' ? 'ol' : 'ul',
      });
      listItems = [];
      listType = null;
    }
  };

  const inline = (text) => richInline(text);

  for (const raw of lines) {
    const line = raw.trimEnd();
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const listItem = line.match(/^\s*([*-]|\d+\.)\s+(.*)$/);

    if (heading) {
      flushList();
      blocks.push({
        type: 'heading',
        tag: `h${Math.min(heading[1].length + 1, 6)}`,
        children: inline(heading[2]),
        direction: null,
        format: '',
        indent: 0,
        version: 1,
      });
    } else if (listItem) {
      const isOrdered = /^\d+\./.test(listItem[1]);
      const type = isOrdered ? 'number' : 'bullet';
      if (listType !== type) {
        flushList();
        listType = type;
      }
      listItems.push({
        type: 'listitem',
        children: inline(listItem[2]),
        value: 1,
        version: 1,
      });
    } else if (line.trim() === '') {
      flushList();
    } else {
      flushList();
      blocks.push({
        type: 'paragraph',
        children: inline(line),
        direction: null,
        format: '',
        indent: 0,
        version: 1,
      });
    }
  }
  flushList();
  return blocks;
}

// Very small inline markdown parser: **bold**, *italic*, [text](url).
// Lexical text nodes use a format bitmask: 1 = bold, 2 = italic.
function richInline(text) {
  const children = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) children.push(textNode(text.slice(last, m.index)));
    const token = m[0];
    if (token.startsWith('**')) {
      children.push(textNode(token.slice(2, -2), 1));
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/\[([^\]]+)\]\(([^)]+)\)/);
      children.push({
        type: 'link',
        version: 1,
        format: '',
        indent: 0,
        direction: null,
        children: [textNode(linkMatch[1])],
        url: linkMatch[2],
        rel: null,
        className: null,
        target: null,
      });
    } else {
      children.push(textNode(token.slice(1, -1), 2));
    }
    last = m.index + token.length;
  }
  if (last < text.length) children.push(textNode(text.slice(last)));
  if (!children.length) children.push(textNode(''));
  return children;
}

function textNode(text, format = 0) {
  return { type: 'text', version: 1, text, style: '', detail: 0, format, mode: 'normal' };
}

async function main() {
  console.log(`Seeding ${STRAPI_URL} ...`);

  // 0. Cleanup -------------------------------------------------------------
  // Pages: remove all previously seeded pages so re-runs stay clean.
  try {
    const res = await api('/pages?pagination[limit]=100');
    const docs = res?.data || [];
    for (const p of docs) {
      try {
        await api(`/pages/${p.documentId}`, { method: 'DELETE' });
      } catch (err) {
        console.warn(`  !! could not delete page ${p.documentId}: ${err.message}`);
      }
    }
    if (docs.length) console.log(`  cleaned ${docs.length} existing page(s)`);
  } catch (err) {
    console.warn(`  !! page cleanup failed: ${err.message}`);
  }

  // Media: reuse files that are already in the library (dedupe by name).
  // Hinweis: /upload/files liefert ein nacktes Array (kein {data}-Envelope).
  const existingFiles = new Map();
  try {
    const list = await api('/upload/files?pagination[limit]=500');
    const rows = Array.isArray(list) ? list : (list?.data || []);
    for (const f of rows) existingFiles.set(f.name.toLowerCase(), f);
  } catch (err) {
    console.warn(`  !! could not list existing media: ${err.message}`);
  }

  // 1. Images -----------------------------------------------------------
  const imageDirs = ['wagen-1', 'wagen-2', 'wagen-3', 'wagen-4', 'carousel'];
  const uploadedMedia = [];
  for (const dir of imageDirs) {
    const dirPath = path.join(GATSBY_ROOT, 'src', 'images', dir);
    let files;
    try {
      files = await readdir(dirPath);
    } catch {
      continue;
    }
    for (const file of files.sort()) {
      if (!/\.(jpe?g|png|webp|avif)$/i.test(file)) continue;
      const filePath = path.join(dirPath, file);
      const existing = existingFiles.get(file.toLowerCase());
      if (existing) {
        uploadedMedia.push({ ...existing, _group: dir });
        console.log(`  reused media: ${dir}/${file} -> id ${existing.id}`);
        continue;
      }
      try {
        const media = await uploadFile(filePath);
        uploadedMedia.push({ ...media, _group: dir });
        console.log(`  uploaded media: ${dir}/${file} -> id ${media.id}`);
      } catch (err) {
        console.warn(`  !! could not upload ${dir}/${file}: ${err.message}`);
      }
    }
  }

  // Single images
  for (const name of ['vm-partyservice-logo.png', 'bierwagen-blurred-bg.png', 'vm-partyverleih-blumen.png', 'hero-image.jpg']) {
    const existing = existingFiles.get(name.toLowerCase());
    if (existing) {
      uploadedMedia.push({ ...existing, _group: 'single' });
      console.log(`  reused media: ${name} -> id ${existing.id}`);
      continue;
    }
    try {
      const media = await uploadFile(path.join(GATSBY_ROOT, 'src', 'images', name));
      uploadedMedia.push({ ...media, _group: 'single' });
      console.log(`  uploaded media: ${name} -> id ${media.id}`);
    } catch (err) {
      console.warn(`  !! could not upload ${name}: ${err.message}`);
    }
  }

  const mediaByGroup = {};
  for (const m of uploadedMedia) {
    mediaByGroup[m._group] = mediaByGroup[m._group] || [];
    mediaByGroup[m._group].push(m);
  }
  const logo = uploadedMedia.find((m) => m.name?.includes('logo'));
  const heroBg = uploadedMedia.find((m) => m.name?.includes('blurred-bg'));
  const blumen = uploadedMedia.find((m) => m.name?.includes('blumen'));

  // 1b. Bierwagen-Detailseiten: eine Seite pro Galeriebild (Bild als Hero
  //     wiederholt), dazu die Galerie-Items mit Caption + Relation auf die
  //     jeweilige Seite. Der Rest der Seiten bleibt leer für die manuelle
  //     Pflege im Admin.
  const galleryItems = [];
  for (const group of ['wagen-1', 'wagen-2', 'wagen-3', 'wagen-4']) {
    const files = (mediaByGroup[group] || [])
      .slice()
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const n = group.split('-')[1];
    for (let i = 0; i < files.length; i++) {
      const m = files[i];
      const caption = `Bierwagen #${n} – Aufnahme ${i + 1}`;
      const slug = `bierwagen-${n}-${i + 1}`;
      try {
        const res = await api('/pages', {
          method: 'POST',
          body: JSON.stringify({
            data: {
              title: caption,
              slug,
              description: caption,
              sections: [
                {
                  __component: 'shared.hero',
                  heading: caption,
                  image: m.id,
                },
              ],
            },
          }),
        });
        galleryItems.push({ image: m.id, caption, page: [res.data.documentId] });
        console.log(`  created page: ${slug}`);
      } catch (err) {
        console.warn(`  !! could not create ${slug}: ${err.message}`);
        galleryItems.push({ image: m.id, caption, page: [] });
      }
    }
  }

  // 2. Pages ----------------------------------------------------------------
  const mdFiles = ['preise.md', 'impressum.md', 'agb.md'];
  const createdPages = [];
  for (const file of mdFiles) {
    try {
      const raw = await readFile(path.join(GATSBY_ROOT, 'src', 'content', file), 'utf8');
      const { meta, body } = frontmatter(raw);
      const slug = (meta?.slug || '').replace(/^\//, '') || path.basename(file, '.md');
      const payload = {
        data: {
          title: meta?.title || path.basename(file, '.md'),
          slug,
          description: meta?.title || undefined,
          sections: [
            {
              __component: 'shared.rich-text',
              content: JSON.stringify(markdownToBlocks(body)),
            },
          ],
        },
      };
      // NOTE: Content-API-Mutationen veröffentlichen in Strapi v5 direkt
      // (getFetchParams setzt status:'published'), ein separater Publish-Schritt entfällt.
      const res = await api('/pages', { method: 'POST', body: JSON.stringify(payload) });
      createdPages.push(res.data);
      console.log(`  created page: ${slug} (documentId ${res.data.documentId})`);
    } catch (err) {
      console.warn(`  !! could not seed ${file}: ${err.message}`);
    }
  }

  // Home page composed from sections
  try {
    const homeSections = [
      {
        __component: 'shared.hero',
        heading: 'Bierwagen mieten für Ihre Party',
        text: 'Vier & Marschländer Partyverleih – In Hamburg und Umgebung',
        ...(heroBg ? { image: heroBg.id } : {}),
        ctaLabel: 'Kontakt aufnehmen',
        ctaUrl: '#kontakt',
      },
      {
        __component: 'shared.rich-text',
        content: JSON.stringify(
          markdownToBlocks(
            'Damit auch Ihr Party-Event ein voller Erfolg wird, nutzen Sie unser Angebot und mieten Sie einen unserer professionell ausgestatteten Bierwagen und weiteres Party-Equipment.'
          )
        ),
      },
      {
        __component: 'shared.image-gallery',
        title: 'Unsere Bierwagen',
        items: galleryItems,
      },
      {
        __component: 'shared.quote',
        text: 'Im Vier- und Marschland sprechen wir gerne durch die Blume und genießen in geselliger Runde ein kühles Bier.',
        ...(blumen ? { image: blumen.id } : {}),
      },
      {
        __component: 'shared.rich-text',
        content: JSON.stringify(
          markdownToBlocks('In diesem Sinne wünschen wir Ihnen ein Gutes Gelingen!\n\nIhr\n\nGerald Schümann')
        ),
      },
      {
        __component: 'shared.partner-links',
        heading: 'Netzwerk / Partnerdienste',
        text: 'Weitere Anbieter von Partyausrüstungen wie Zelte zum Mieten oder Catering:',
        links: [
          { label: 'elze-event.de', url: 'https://elze-event.de/' },
          { label: 'hamburg-event-team.de', url: 'https://www.hamburg-event-team.de/' },
        ],
      },
      {
        __component: 'shared.contact',
        heading: 'Kontaktieren Sie uns',
        text: 'Wir beraten Sie gerne und finden heraus, welches Angebot für Sie am besten passt. Wir freuen uns auf Ihre Nachricht!',
        phone: '+49 (0)170 723 33 39 (bevorzugt)',
        email: 'info@vm-partyverleih.de',
      },
    ];

    const res = await api('/pages', {
      method: 'POST',
      body: JSON.stringify({
        data: {
          title: 'Startseite',
          slug: 'startseite',
          description: 'Verleih von Bierwagen und Zubehör für Feiern und Partys im Vier- und Marschland und dem Raum Hamburg.',
          sections: homeSections,
        },
      }),
    });
    createdPages.push(res.data);
    console.log(`  created page: startseite (documentId ${res.data.documentId})`);
  } catch (err) {
    console.warn(`  !! could not seed home page: ${err.message}`);
  }

  // 3. Site settings ---------------------------------------------------------
  try {
    const menuLinks = createdPages
      .filter((p) => p.documentId)
      .sort((a, b) => (a.slug === 'startseite' ? -1 : b.slug === 'startseite' ? 1 : a.slug.localeCompare(b.slug)))
      .map((p) => ({ label: p.title || p.slug, page: p.documentId }));

    const res = await api('/site-setting', {
      method: 'PUT',
      body: JSON.stringify({
        data: {
          siteName: 'Vier & Marschländer Partyverleih',
          siteDescription:
            'Verleih von Bierwagen und Zubehör für Feiern und Partys für das Vier- und Marschland und dem Raum Hamburg.',
          siteTagline: 'In Hamburg und Umgebung',
          phone: '+49 (0)170 723 33 39',
          email: 'info@vm-partyverleih.de',
          address: 'Norderquerweg 41, 21037 Hamburg',
          ...(logo ? { logo: logo.id } : {}),
          footerNote: 'Impressum & Datenschutz',
          menuLinks: menuLinks.map(({ label, page }) => ({ label, page: page ? [page] : undefined })),
        },
      }),
    });
    console.log('  site settings updated');
  } catch (err) {
    console.warn(`  !! could not seed site settings: ${err.message}`);
  }

  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
