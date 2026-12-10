// Registry: mappt __component-UIDs auf Astro-Komponenten.
// Neue Sections im Backend (shared.*) hier eintragen + Komponente anlegen.
import Hero from '../components/sections/Hero.astro';
import RichTextSection from '../components/sections/RichTextSection.astro';
import ImageGallery from '../components/sections/ImageGallery.astro';
import Quote from '../components/sections/Quote.astro';
import Contact from '../components/sections/Contact.astro';
import PartnerLinks from '../components/sections/PartnerLinks.astro';

export const sectionRegistry = {
  'shared.hero': Hero,
  'shared.rich-text': RichTextSection,
  'shared.image-gallery': ImageGallery,
  'shared.image-carousel': ImageGallery,
  'shared.quote': Quote,
  'shared.contact': Contact,
  'shared.partner-links': PartnerLinks,
};

/** Liefert die Komponente für eine Section oder null (unbekannte Typen werden übersprungen). */
export function getSectionComponent(componentUid) {
  return sectionRegistry[componentUid] || null;
}
