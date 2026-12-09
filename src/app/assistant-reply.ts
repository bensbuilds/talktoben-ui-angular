// Parse assistant Markdown into blocks, project cards, and safe links.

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
const FENCE = /```(?:([\w+-]*)\n)?([\s\S]*?)```|```(?:([\w+-]*)\n)?([\s\S]*)$/g;
/** Inline code, links, or emphasis that Next unwraps to plain text. */
const INLINE_TOKEN =
  /`([^`\n]+)`|\[[^\]\n]*\]\([^)\n]*\)|\*\*([^*]+)\*\*|__([^_]+)__|(?<!\*)\*([^*]+)\*(?!\*)|(?<!_)_([^_]+)_(?!_)/g;
const USER_LINKABLE = /https?:\/\/[^\s]+|\bUnder the Hood\b/g;

/** One piece of a paragraph or list item. */
export type InlinePart =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'link'; href: string; label: string; external: boolean };

/** A block of an assistant reply, after the same Markdown pass the Next.js client uses. */
export type ReplyBlock =
  | { kind: 'paragraph'; lines: InlinePart[][] }
  | { kind: 'list'; ordered: boolean; items: InlinePart[][] }
  | { kind: 'code'; text: string };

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
    (_match, index: string) => blocks[Number(index)],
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

/** Split a reply into paragraphs, lists, and fenced code the template can render. */
export function parseAssistantReply(text: string): ReplyBlock[] {
  const prepared = prepareAssistantMarkdown(text).replace(/\r\n/g, '\n');
  if (prepared.trim() === '') {
    return [];
  }
  const blocks: ReplyBlock[] = [];
  let last = 0;
  for (const match of prepared.matchAll(FENCE)) {
    const index = match.index as number;
    if (index > last) {
      blocks.push(...parseTextBlocks(prepared.slice(last, index)));
    }
    const body = (match[2] ?? (match[4] as string)).replace(/\n$/, '');
    blocks.push({ kind: 'code', text: body });
    last = index + match[0].length;
  }
  if (last < prepared.length) {
    blocks.push(...parseTextBlocks(prepared.slice(last)));
  }
  return blocks;
}

/**
 * Linkify user bubble text the same way Next `LinkedText` does:
 * bare https URLs and the words "Under the Hood".
 */
export function linkifyUserText(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(USER_LINKABLE)) {
    const raw = match[0];
    const index = match.index as number;
    if (index > lastIndex) {
      parts.push({ kind: 'text', text: text.slice(lastIndex, index) });
    }
    if (raw === 'Under the Hood') {
      parts.push({
        kind: 'link',
        href: '#under-the-hood',
        label: 'Under the Hood',
        external: false,
      });
    } else {
      const trimmed = raw.replace(TRAILING_PUNCTUATION, '');
      const trailing = raw.slice(trimmed.length);
      parts.push({
        kind: 'link',
        href: trimmed,
        label: trimmed.replace(/^https?:\/\//, ''),
        external: true,
      });
      if (trailing) {
        parts.push({ kind: 'text', text: trailing });
      }
    }
    lastIndex = index + raw.length;
  }
  if (lastIndex < text.length) {
    parts.push({ kind: 'text', text: text.slice(lastIndex) });
  }
  return parts.length > 0 ? parts : [{ kind: 'text', text }];
}

/**
 * Smooth-scroll to Under the Hood and sync the hash, matching the Next.js client.
 */
export function scrollToUnderTheHood(
  doc: Pick<Document, 'querySelector'> = document,
  historyApi: Pick<History, 'replaceState'> = history,
): boolean {
  const target = doc.querySelector('#under-the-hood');
  if (!target || typeof (target as HTMLElement).scrollIntoView !== 'function') {
    return false;
  }
  (target as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'start' });
  historyApi.replaceState(null, '', '#under-the-hood');
  return true;
}

/** True for http(s), same-origin paths, and in-page hashes. */
export function isSafeHref(href: string): boolean {
  if (href.startsWith('/') && !href.startsWith('//')) {
    return true;
  }
  if (href.startsWith('#') && !href.startsWith('#//')) {
    return true;
  }
  return /^https?:\/\//i.test(href);
}

function parseTextBlocks(text: string): ReplyBlock[] {
  if (text.trim() === '') {
    return [];
  }
  const blocks: ReplyBlock[] = [];
  for (const block of text.split(/\n{2,}/)) {
    if (block.trim() === '') {
      continue;
    }
    const lines = block.split('\n');
    const bullets = lines.filter((line) => line.trim() !== '');
    if (bullets.length > 0 && bullets.every((line) => /^[-*]\s+/.test(line))) {
      blocks.push({
        kind: 'list',
        ordered: false,
        items: bullets.map((line) => inlineParts(line.replace(/^[-*]\s+/, ''))),
      });
      continue;
    }
    if (bullets.length > 0 && bullets.every((line) => /^\d+\.\s+/.test(line))) {
      blocks.push({
        kind: 'list',
        ordered: true,
        items: bullets.map((line) => inlineParts(line.replace(/^\d+\.\s+/, ''))),
      });
      continue;
    }
    blocks.push({ kind: 'paragraph', lines: lines.map((line) => inlineParts(line)) });
  }
  return blocks;
}

function inlineParts(source: string): InlinePart[] {
  const parts: InlinePart[] = [];
  let last = 0;
  for (const match of source.matchAll(INLINE_TOKEN)) {
    const index = match.index as number;
    if (index > last) {
      parts.push({ kind: 'text', text: source.slice(last, index) });
    }
    const full = match[0];
    if (full.startsWith('`')) {
      parts.push({ kind: 'code', text: match[1] as string });
    } else if (full.startsWith('[')) {
      LINK.lastIndex = 0;
      const linkMatch = LINK.exec(full);
      const rawLabel = linkMatch?.[1] as string;
      const href = linkMatch?.[2] as string;
      if (!isSafeHref(href)) {
        parts.push({ kind: 'text', text: full });
      } else {
        parts.push({
          kind: 'link',
          href,
          label: rawLabel === href ? href.replace(/^https?:\/\//, '') : rawLabel,
          external: /^https?:\/\//i.test(href),
        });
      }
    } else {
      // Match Next unwrapDisallowed for strong/em: keep the words, drop the markers.
      const unwrapped = (match[2] ?? match[3] ?? match[4] ?? match[5]) as string;
      parts.push({ kind: 'text', text: unwrapped });
    }
    last = index + full.length;
  }
  if (last < source.length) {
    parts.push({ kind: 'text', text: source.slice(last) });
  }
  return mergeAdjacentText(parts);
}

function mergeAdjacentText(parts: InlinePart[]): InlinePart[] {
  const merged: InlinePart[] = [];
  for (const part of parts) {
    const prev = merged[merged.length - 1];
    if (part.kind === 'text' && prev?.kind === 'text') {
      prev.text += part.text;
      continue;
    }
    merged.push(part.kind === 'text' ? { ...part } : part);
  }
  return merged;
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
