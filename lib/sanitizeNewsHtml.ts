import { countWords } from '@/lib/countWords';

const ALLOWED_TAGS = new Set([
  'b',
  'strong',
  'i',
  'em',
  'u',
  'p',
  'br',
  'ul',
  'ol',
  'li',
  'h3',
  'h4',
  'span',
  'font',
]);

const DROP_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'template',
  'noscript',
]);

const VOID_TAGS = new Set(['br']);
const FONT_SIZE_VALUES: Record<string, string> = {
  '1': '8px',
  '2': '10px',
  '3': '13px',
  '4': '16px',
  '5': '18px',
  '6': '24px',
  '7': '32px',
};
const STYLE_PROPERTIES = new Set([
  'color',
  'font-size',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-align',
]);
const BLOCK_ALIGNMENT_TAGS = new Set(['p', 'div', 'h3', 'h4', 'li']);

interface ParsedTag {
  name: string;
  closing: boolean;
  selfClosing: boolean;
  attributes: string;
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&(?!#(?:\d+|x[\da-f]+);|[a-z][\da-z]+;)/gi, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function findTagEnd(html: string, start: number): number {
  let quote: '"' | "'" | null = null;
  for (let index = start + 1; index < html.length; index += 1) {
    const character = html[index];
    if (quote) {
      if (character === quote) quote = null;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '>') {
      return index;
    }
  }
  return -1;
}

function parseTag(token: string): ParsedTag | null {
  if (token.startsWith('<!') || token.startsWith('<?')) return null;
  const match = /^<(\/)?([a-z][a-z\d:-]*)([\s\S]*?)>$/.exec(token);
  if (!match?.[2]) return null;
  const attributes = match[3] || '';
  return {
    name: match[2].toLowerCase(),
    closing: Boolean(match[1]),
    selfClosing: !match[1] && /\/\s*$/.test(attributes),
    attributes: attributes.replace(/\/\s*$/, ''),
  };
}

function parseAttributes(source: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const expression =
    /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of source.matchAll(expression)) {
    const name = match[1]?.toLowerCase();
    if (!name) continue;
    attributes.set(name, match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attributes;
}

function isSafeColor(value: string): boolean {
  return (
    /^#[\da-f]{3,8}$/i.test(value) ||
    /^rgba?\(\s*\d{1,3}%?\s*,\s*\d{1,3}%?\s*,\s*\d{1,3}%?(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(
      value
    ) ||
    /^(?:black|white|red|green|blue|gray|grey|orange|purple|pink|yellow|teal|navy|transparent)$/i.test(
      value
    )
  );
}

function isSafeFontSize(value: string): boolean {
  if (/^(?:xx-small|x-small|small|medium|large|x-large|xx-large|smaller|larger)$/i.test(value)) {
    return true;
  }
  const match = /^(\d+(?:\.\d+)?)(px|pt|em|rem|%)$/i.exec(value);
  if (!match) return false;
  const size = Number(match[1]);
  const unit = match[2].toLowerCase();
  const maximum = unit === '%' ? 300 : unit === 'em' || unit === 'rem' ? 4 : 48;
  return size >= 0.5 && size <= maximum;
}

function isSafeStyleValue(property: string, value: string): boolean {
  if (
    !value ||
    /[<>{}"'\\]/.test(value) ||
    /(?:url|expression|javascript)\s*[:(]/i.test(value)
  ) {
    return false;
  }

  switch (property) {
    case 'color':
      return isSafeColor(value);
    case 'font-size':
      return isSafeFontSize(value);
    case 'font-weight':
      return /^(?:normal|bold|[1-9]00)$/i.test(value);
    case 'font-style':
      return /^(?:normal|italic|oblique)$/i.test(value);
    case 'text-decoration':
      return /^(?:none|underline|line-through|overline)$/i.test(value);
    case 'text-align':
      return /^(?:left|center|right|justify)$/i.test(value);
    default:
      return false;
  }
}

function sanitizeStyle(source: string, tagName: string): string {
  const safeDeclarations = new Map<string, string>();
  for (const declaration of source.split(';')) {
    const separator = declaration.indexOf(':');
    if (separator < 1) continue;
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim().toLowerCase();
    if (
      STYLE_PROPERTIES.has(property) &&
      (property !== 'text-align' || BLOCK_ALIGNMENT_TAGS.has(tagName)) &&
      isSafeStyleValue(property, value)
    ) {
      safeDeclarations.set(property, value);
    }
  }
  return [...safeDeclarations]
    .map(([property, value]) => `${property}: ${value}`)
    .join('; ');
}

function sanitizeTagStyle(tag: ParsedTag): string {
  const attributes = parseAttributes(tag.attributes);
  const safeStyles = sanitizeStyle(attributes.get('style') || '', tag.name)
    .split(';')
    .map((style) => style.trim())
    .filter(Boolean);
  const alignment = attributes.get('align')?.trim().toLowerCase();
  if (
    BLOCK_ALIGNMENT_TAGS.has(tag.name) &&
    alignment &&
    isSafeStyleValue('text-align', alignment)
  ) {
    safeStyles.push(`text-align: ${alignment}`);
  }

  if (tag.name === 'font') {
    const color = attributes.get('color');
    if (color && isSafeColor(color.trim())) {
      safeStyles.push(`color: ${color.trim().toLowerCase()}`);
    }
    const size = attributes.get('size');
    if (size && FONT_SIZE_VALUES[size.trim()]) {
      safeStyles.push(`font-size: ${FONT_SIZE_VALUES[size.trim()]}`);
    }
  }

  const declarations = new Map<string, string>();
  for (const style of safeStyles) {
    const separator = style.indexOf(':');
    if (separator > 0) {
      declarations.set(
        style.slice(0, separator).trim(),
        style.slice(separator + 1).trim()
      );
    }
  }
  return [...declarations]
    .map(([property, value]) => `${property}: ${value}`)
    .join('; ');
}

function skipDangerousElement(
  html: string,
  tagName: string,
  afterOpeningTag: number
): number {
  const closingTag = new RegExp(`<\\/\\s*${tagName}\\s*>`, 'ig');
  closingTag.lastIndex = afterOpeningTag;
  const match = closingTag.exec(html);
  return match ? closingTag.lastIndex : html.length;
}

export function sanitizeNewsHtml(value: string): string {
  let index = 0;
  let output = '';
  const openTags: string[] = [];

  while (index < value.length) {
    const openingIndex = value.indexOf('<', index);
    if (openingIndex < 0) {
      output += escapeHtmlText(value.slice(index));
      break;
    }
    output += escapeHtmlText(value.slice(index, openingIndex));

    const tagEnd = findTagEnd(value, openingIndex);
    if (tagEnd < 0) {
      output += '&lt;';
      index = openingIndex + 1;
      continue;
    }

    const token = value.slice(openingIndex, tagEnd + 1);
    const tag = parseTag(token);
    if (!tag) {
      index = tagEnd + 1;
      continue;
    }

    if (
      !tag.closing &&
      !tag.selfClosing &&
      DROP_CONTENT_TAGS.has(tag.name)
    ) {
      index = skipDangerousElement(value, tag.name, tagEnd + 1);
      continue;
    }

    const safeTagName = tag.name === 'div' ? 'p' : tag.name;
    if (ALLOWED_TAGS.has(safeTagName)) {
      if (tag.closing) {
        if (!VOID_TAGS.has(safeTagName)) {
          const matchingIndex = openTags.lastIndexOf(safeTagName);
          if (matchingIndex >= 0) {
            while (openTags.length > matchingIndex) {
              output += `</${openTags.pop()}>`;
            }
          }
        }
      } else {
        const style = sanitizeTagStyle(tag);
        output += `<${safeTagName}${style ? ` style="${style}"` : ''}>`;
        if (!VOID_TAGS.has(safeTagName) && !tag.selfClosing) {
          openTags.push(safeTagName);
        }
      }
    }

    index = tagEnd + 1;
  }

  while (openTags.length > 0) {
    output += `</${openTags.pop()}>`;
  }
  return output;
}

export function countNewsHtmlWords(value: string): number {
  const plainText = value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#0*160;|&#x0*a0;/gi, ' ');
  return countWords(plainText);
}

export function truncateNewsHtmlWords(value: string, limit: number): string {
  if (!Number.isFinite(limit) || limit <= 0) return '';

  const safeHtml = sanitizeNewsHtml(value).replace(
    /&nbsp;|&#0*160;|&#x0*a0;/gi,
    ' '
  );
  const hasMoreContent = countNewsHtmlWords(safeHtml) > Math.floor(limit);
  if (!hasMoreContent) return safeHtml;
  const tokens = safeHtml.match(/<[^>]*>|[^<]+/g) || [];
  const openTags: string[] = [];
  let remainingWords = Math.floor(limit);
  let output = '';
  let truncated = false;

  for (const token of tokens) {
    if (token.startsWith('<')) {
      const tag = parseTag(token);
      output += token;
      if (!tag || VOID_TAGS.has(tag.name)) continue;
      if (tag.closing) {
        const matchingIndex = openTags.lastIndexOf(tag.name);
        if (matchingIndex >= 0) openTags.splice(matchingIndex, 1);
      } else if (!tag.selfClosing) {
        openTags.push(tag.name);
      }
      continue;
    }

    const words: Array<{ index: number; length: number }> = [];
    const wordPattern = /\S+/g;
    let wordMatch = wordPattern.exec(token);
    while (wordMatch) {
      words.push({ index: wordMatch.index, length: wordMatch[0].length });
      wordMatch = wordPattern.exec(token);
    }
    if (words.length <= remainingWords) {
      output += token;
      remainingWords -= words.length;
      if (remainingWords === 0) {
        output += '…';
        truncated = true;
        break;
      }
      continue;
    }

    const cutoff =
      remainingWords > 0
        ? (words[remainingWords - 1]?.index ?? 0) +
          (words[remainingWords - 1]?.length ?? 0)
        : 0;
    output += remainingWords > 0 ? token.slice(0, cutoff) : '';
    output += '…';
    truncated = true;
    break;
  }

  if (truncated) {
    while (openTags.length > 0) {
      output += `</${openTags.pop()}>`;
    }
  }
  return output;
}

export function newsHtmlToPlainText(value: string): string {
  const safeHtml = sanitizeNewsHtml(value);
  return safeHtml
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(?:p|li|h3|h4)>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#0*160;|&#x0*a0;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
