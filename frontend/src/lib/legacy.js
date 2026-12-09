// Alte Gatsby-URLs → neue Ziele.
// Server-Modus: middleware.js leitet permanent (301) um.
// Statischer Build: [...slug].astro erzeugt Umleitungsseiten (meta refresh).
export const LEGACY_REDIRECTS = {
  '/md/impressum': '/impressum',
  '/md/agb': '/agb',
  '/md/preise': '/preise',
  // Die wagen1-4-Seiten der alten Site waren Platzhalter (Lorem ipsum);
  // die Bildergalerie aller Bierwagen hängt jetzt auf der Startseite.
  '/wagen1': '/',
  '/wagen2': '/',
  '/wagen3': '/',
  '/wagen4': '/',
  // Die Startseite liegt unter /, nicht unter /startseite.
  '/startseite': '/',
};
