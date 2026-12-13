// Middleware-Liste. Der CORS-Eintrag liest seine Origins aus CORS_ORIGINS
// (komma-getrennte Liste, z.B. "https://vm-partyverleih.de,https://www.…").
// Default "*" — für den Public-API-Zugriff aus dem Frontend.
module.exports = ({ env }) => [
  'strapi::logger',
  'strapi::errors',
  'strapi::security',
  {
    name: 'strapi::cors',
    config: {
      origin: env('CORS_ORIGINS', '*'),
    },
  },
  'strapi::poweredBy',
  'strapi::query',
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];
