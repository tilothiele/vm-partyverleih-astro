'use strict';

/**
 * App lifecycle: preview handler, public read permissions and
 * an optional webhook that can trigger a static rebuild on publish.
 */

const PREVIEW_UID = 'api::page.page';

module.exports = {
  register({ strapi }) {
    configurePreview(strapi);
  },

  async bootstrap({ strapi }) {
    configurePreview(strapi);
    await grantPublicReadPermissions(strapi);
    registerPublishWebhook(strapi);
  },
};

function configurePreview(strapi) {
  // Client-URL = die vom BROWSER erreichbare Frontend-Adresse (Produktion:
  // öffentliche Domain, dev: localhost). Die Preview-URL, die das Admin-Panel
  // öffnet, wird daraus gebaut — nie hart auf localhost festlegen.
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:4321';
  const previewSecret = process.env.PREVIEW_SECRET || '';

  // Ohne Secret prüft das Frontend /preview nicht (jeder Versuch = 403);
  // deshalb blending sich das Preview-Feature erst ein, wenn ein Secret gesetzt ist.
  strapi.config.set('admin.preview', {
    enabled: !!previewSecret,
    config: {
      allowedOrigins: [clientUrl],
      async handler(uid, { documentId, status }) {
        if (uid !== PREVIEW_UID || !documentId) return undefined;
        try {
          const doc = await strapi.documents(uid).findOne({
            documentId,
            status: status === 'published' ? 'published' : 'draft',
            fields: ['slug'],
          });
          if (!doc) return undefined;
          const params = new URLSearchParams({
            secret: previewSecret,
            slug: doc.slug || '',
            status: status || 'draft',
          });
          return `${clientUrl}/preview?${params.toString()}`;
        } catch (err) {
          strapi.log.error(`Preview handler failed for ${uid}: ${err.message}`);
          return undefined;
        }
      },
    },
  });
}

const PUBLIC_ACTIONS = [
  'api::page.page.find',
  'api::page.page.findOne',
  'api::site-setting.site-setting.find',
  'api::site-setting.site-setting.findOne',
];

async function grantPublicReadPermissions(strapi) {
  try {
    const publicRole = await strapi.db
      .query('plugin::users-permissions.role')
      .findOne({ where: { type: 'public' } });
    if (!publicRole) return;

    const permissionModel = strapi.db.query('plugin::users-permissions.permission');
    for (const action of PUBLIC_ACTIONS) {
      const existing = await permissionModel.findOne({
        where: { action, role: publicRole.id },
      });
      if (!existing) {
        await permissionModel.create({
          data: { action, role: publicRole.id, type: 'public' },
        });
      }
    }
  } catch (err) {
    strapi.log.warn(`Could not grant public permissions automatically: ${err.message}`);
  }
}

/**
 * Fires a webhook (if REBUILD_WEBHOOK_URL is set) whenever a page is
 * published or unpublished, so a static site build can be refreshed.
 */
function registerPublishWebhook(strapi) {
  const webhookUrl = process.env.REBUILD_WEBHOOK_URL;
  if (!webhookUrl) return;

  let lastFired = 0;
  const fire = async (event) => {
    // debounce bursts (e.g. seeding many pages)
    const now = Date.now();
    if (now - lastFired < 2000) return;
    lastFired = now;
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ event, at: new Date().toISOString() }),
      });
      strapi.log.info(`Publish webhook sent: ${event}`);
    } catch (err) {
      strapi.log.warn(`Publish webhook failed: ${err.message}`);
    }
  };

  strapi.db.lifecycles.subscribe({
    models: [PREVIEW_UID],
    async afterCreate(event) {
      if (event.result && event.result.publishedAt) fire('page.publish');
    },
    async afterUpdate(event) {
      fire('page.change');
    },
    async afterDelete(event) {
      fire('page.delete');
    },
  });
}
