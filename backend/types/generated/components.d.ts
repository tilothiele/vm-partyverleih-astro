import type { Schema, Struct } from '@strapi/strapi';

export interface SharedContact extends Struct.ComponentSchema {
  collectionName: 'components_shared_contact_blocks';
  info: {
    displayName: 'Contact';
    icon: 'paperplane';
  };
  attributes: {
    email: Schema.Attribute.String;
    heading: Schema.Attribute.String;
    note: Schema.Attribute.Text;
    phone: Schema.Attribute.String;
    text: Schema.Attribute.Text;
  };
}

export interface SharedGalleryItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_gallery_items';
  info: {
    description: 'Ein Galeriebild mit Bildunterschrift und optionaler Zielseite';
    displayName: 'Gallery Item';
    icon: 'picture';
  };
  attributes: {
    caption: Schema.Attribute.Text;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    page: Schema.Attribute.Relation<'oneToOne', 'api::page.page'>;
  };
}

export interface SharedHero extends Struct.ComponentSchema {
  collectionName: 'components_shared_heroes';
  info: {
    displayName: 'Hero';
    icon: 'camera';
  };
  attributes: {
    ctaLabel: Schema.Attribute.String;
    ctaUrl: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    image: Schema.Attribute.Media<'images'>;
    note: Schema.Attribute.Text;
    text: Schema.Attribute.Text;
  };
}

export interface SharedImageCarousel extends Struct.ComponentSchema {
  collectionName: 'components_shared_image_carousels';
  info: {
    description: 'Karussell aus Galerie-Items (Bild, Untertitel, Zielseite)';
    displayName: 'Image Carousel';
    icon: 'slider';
  };
  attributes: {
    items: Schema.Attribute.Component<'shared.gallery-item', true>;
    title: Schema.Attribute.String;
  };
}

export interface SharedImageGallery extends Struct.ComponentSchema {
  collectionName: 'components_shared_image_galleries';
  info: {
    displayName: 'Image Gallery';
    icon: 'grid';
  };
  attributes: {
    items: Schema.Attribute.Component<'shared.gallery-item', true>;
    title: Schema.Attribute.String;
  };
}

export interface SharedMenuLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_menu_links';
  info: {
    displayName: 'Menu Link';
    icon: 'bulletList';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    openInNewTab: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    page: Schema.Attribute.Relation<'oneToOne', 'api::page.page'>;
    url: Schema.Attribute.String;
  };
}

export interface SharedPartnerLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_partner_link_items';
  info: {
    displayName: 'Partner Link';
    icon: 'globe';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedPartnerLinks extends Struct.ComponentSchema {
  collectionName: 'components_shared_partner_links';
  info: {
    displayName: 'Partner Links';
    icon: 'link';
  };
  attributes: {
    heading: Schema.Attribute.String;
    links: Schema.Attribute.Component<'shared.partner-link', true>;
    text: Schema.Attribute.Text;
  };
}

export interface SharedQuote extends Struct.ComponentSchema {
  collectionName: 'components_shared_quotes';
  info: {
    displayName: 'Quote';
    icon: 'quoteRight';
  };
  attributes: {
    accent: Schema.Attribute.String;
    author: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images' | 'files' | 'videos'>;
    text: Schema.Attribute.Text & Schema.Attribute.Required;
  };
}

export interface SharedRichText extends Struct.ComponentSchema {
  collectionName: 'components_shared_rich_texts';
  info: {
    displayName: 'Rich Text';
    icon: 'alignLeft';
  };
  attributes: {
    content: Schema.Attribute.RichText & Schema.Attribute.Required;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'shared.contact': SharedContact;
      'shared.gallery-item': SharedGalleryItem;
      'shared.hero': SharedHero;
      'shared.image-carousel': SharedImageCarousel;
      'shared.image-gallery': SharedImageGallery;
      'shared.menu-link': SharedMenuLink;
      'shared.partner-link': SharedPartnerLink;
      'shared.partner-links': SharedPartnerLinks;
      'shared.quote': SharedQuote;
      'shared.rich-text': SharedRichText;
    }
  }
}
