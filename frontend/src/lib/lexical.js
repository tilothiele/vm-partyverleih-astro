// Lexical (Strapi rich text) → HTML.
//
// Strapi stores richtext attributes as JSON strings containing lexical nodes.
// The seed produces: paragraph, heading, list, listitem, text, link.
// The admin editor may produce more (quote, blockquote, linebreak,
// horizontalrule, image, ...); unknown node types fall back to their children.

const TEXT_FORMATS = [
  [1, 'strong'], // BOLD
  [2, 'em'], // ITALIC
  [4, 's'], // STRIKETHROUGH
  [8, 'u'], // UNDERLINE (rendered as plain underline via style)
  [16, 'code'], // CODE
];

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderText(node) {
  let html = escapeHtml(node.text ?? '');
  const format = node.format || 0;
  for (const [bit, tag] of TEXT_FORMATS) {
    if ((format & bit) !== 0) {
      html = tag === 'u' ? `<u>${html}</u>` : `<${tag}>${html}</${tag}>`;
    }
  }
  return html;
}

function renderChildren(node) {
  return (node.children || []).map(renderNode).join('');
}

function renderNode(node) {
  if (!node || typeof node !== 'object') return '';
  switch (node.type) {
    case 'text':
      return renderText(node);
    case 'linebreak':
      return '<br>';
    case 'horizontalrule':
      return '<hr>';
    case 'link': {
      const href = escapeHtml(node.url || '');
      const inner = renderChildren(node) || href;
      const rel = node.newTab || node.target === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${href}"${rel}>${inner}</a>`;
    }
    case 'paragraph':
      return `<p>${renderChildren(node)}</p>`;
    case 'heading': {
      const tag = /^h[1-6]$/.test(node.tag || '') ? node.tag : 'h2';
      return `<${tag}>${renderChildren(node)}</${tag}>`;
    }
    case 'list': {
      const tag = node.listType === 'number' ? 'ol' : 'ul';
      return `<${tag}>${renderChildren(node)}</${tag}>`;
    }
    case 'listitem':
      return `<li>${renderChildren(node)}</li>`;
    case 'quote':
    case 'blockquote':
      return `<blockquote>${renderChildren(node)}</blockquote>`;
    default:
      // Unknown node types: render children if any, otherwise skip.
      if (node.children && node.children.length) return renderChildren(node);
      return '';
  }
}

/** Convert a lexical blocks array (or JSON string) to an HTML string. */
export function lexicalToHtml(content) {
  let blocks = content;
  if (typeof blocks === 'string') {
    try {
      blocks = JSON.parse(blocks);
    } catch {
      return `<p>${escapeHtml(content)}</p>`;
    }
  }
  if (!Array.isArray(blocks)) return '';
  return blocks.map(renderNode).join('\n');
}
