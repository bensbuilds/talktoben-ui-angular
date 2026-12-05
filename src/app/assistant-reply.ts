import type { ProfileProject } from './profile';

/** A public site card from GET /api/profile. */
export type ProjectCard = ProfileProject;

const MASK_START = '\uE000';
const MASK_END = '\uE001';

/** Fenced code, inline code (including an unclosed span), and existing Markdown links. */
const PROTECTED = /```[\s\S]*?```|```[\s\S]*$|`[^`\n]*`|`[^`\n]*$|\[[^\]\n]*\]\([^)\n]*\)/g;

const BARE_URL = /https?:\/\/[^\s<>\]]+/g;
const TRAILING_PUNCTUATION = /[),.;:!?]+$/u;
const LINK = /\[([^\]\n]*)\]\(([^)\n]*)\)/g;

/** One piece of a paragraph or list item. */
export type InlinePart =
  { kind: 'text'; text: string } | { kind: 'link'; href: string; label: string; external: boolean };

/** A block of an assistant reply, after the same Markdown pass the Next.js client uses. */
export type ReplyBlock =
  | { kind: 'paragraph'; lines: InlinePart[][] }
  | { kind: 'list'; ordered: boolean; items: InlinePart[][] };

/**
 * Turn bare http(s) URLs and the words "Under the Hood" into Markdown links.
 * Existing links and code are preserved.
 */
export function prepareAssistantMarkdown(text: string): string {
  const blocks: string[] = [];
  const masked = text.replace(PROTECTED, (match) => {
    const token = `${MASK_START}${blocks.length}${MASK_END}`;
    blocks.push(match);
    return token;
  });
  const linked = linkifyBareUrls(masked).replace(
    /\bUnder the Hood\b/g,
    '[Under the Hood](#under-the-hood)',
  );
  return linked.replace(
    new RegExp(`${MASK_START}(\\d+)${MASK_END}`, 'g'),
    (_match, index: string) => blocks[Number(index)] ?? _match,
  );
}

/**
 * Profile cards whose URL appears in `text`, in profile order.
 * A card matches its own URL or a deeper path on that same https host.
 */
export function projectsMentionedInReply(
  text: string,
  projects: readonly ProjectCard[],
): ProjectCard[] {
  const mentioned: ProjectCard[] = [];
  const seen = new Set<string>();
  for (const project of projects) {
    const want = canonicalHttps(project.url);
    if (!want || seen.has(want)) {
      continue;
    }
    if (replyHasUrl(text, want)) {
      seen.add(want);
      mentioned.push(project);
    }
  }
  return mentioned;
}

/**
 * Replies that admit a gap get the "Send this question to the real Ben" button.
 * The model uses both straight and curly apostrophes.
 */
export function looksLikeUnknownAnswer(content: string): boolean {
  return /not in (my |the )?(public |published )?notes|not (coming |in my )?mind|can('t|’t|not) remember|offhand|have to ask (the real )?Ben|I('ll| will) have to ask (the real )?Ben|don('t|’t) have (that |it |that one )?(written|locked|documented)|written down/i.test(
    content,
  );
}

/** Split a reply into paragraphs and lists the template can render. */
export function parseAssistantReply(text: string): ReplyBlock[] {
  const prepared = prepareAssistantMarkdown(text).replace(/\r\n/g, '\n');
  if (prepared.trim() === '') {
    return [];
  }
  return prepared.split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    const bullets = lines.filter((line) => line.trim() !== '');
    if (bullets.length > 0 && bullets.every((line) => /^[-*]\s+/.test(line))) {
      return {
        kind: 'list',
        ordered: false,
        items: bullets.map((line) => inlineParts(line.replace(/^[-*]\s+/, ''))),
      };
    }
    if (bullets.length > 0 && bullets.every((line) => /^\d+\.\s+/.test(line))) {
      return {
        kind: 'list',
        ordered: true,
        items: bullets.map((line) => inlineParts(line.replace(/^\d+\.\s+/, ''))),
      };
    }
    return { kind: 'paragraph', lines: lines.map((line) => inlineParts(line)) };
  });
}

function inlineParts(source: string): InlinePart[] {
  const parts: InlinePart[] = [];
  let last = 0;
  for (const match of source.matchAll(LINK)) {
    const index = match.index ?? 0;
    if (index > last) {
      parts.push({ kind: 'text', text: source.slice(last, index) });
    }
    const rawLabel = match[1] ?? '';
    const href = match[2] ?? '';
    if (!isSafeHref(href)) {
      parts.push({ kind: 'text', text: match[0] });
    } else {
      parts.push({
        kind: 'link',
        href,
        label: rawLabel === href ? href.replace(/^https?:\/\//, '') : rawLabel,
        external: /^https?:\/\//i.test(href),
      });
    }
    last = index + match[0].length;
  }
  if (last < source.length) {
    parts.push({ kind: 'text', text: source.slice(last) });
  }
  return parts;
}

function isSafeHref(href: string): boolean {
  if (href.startsWith('/') && !href.startsWith('//')) {
    return true;
  }
  if (href.startsWith('#') && !href.startsWith('#//')) {
    return true;
  }
  return /^https?:\/\//i.test(href);
}

function linkifyBareUrls(text: string): string {
  return text.replace(BARE_URL, (raw) => {
    const trimmed = raw.replace(TRAILING_PUNCTUATION, '');
    const trailing = raw.slice(trimmed.length);
    return `[${trimmed}](${trimmed})${trailing}`;
  });
}

function canonicalHttps(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') {
    return null;
  }
  return `${url.host.toLowerCase()}${url.pathname.replace(/\/+$/, '')}`;
}

function replyHasUrl(text: string, want: string): boolean {
  for (const match of text.matchAll(BARE_URL)) {
    const got = canonicalHttps(match[0].replace(TRAILING_PUNCTUATION, ''));
    if (!got) {
      continue;
    }
    if (got === want || got.startsWith(`${want}/`)) {
      return true;
    }
  }
  return false;
}
