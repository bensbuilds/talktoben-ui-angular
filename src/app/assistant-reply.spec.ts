import { vi } from 'vitest';
import {
  isSafeHref,
  linkifyUserText,
  looksLikeUnknownAnswer,
  parseAssistantReply,
  prepareAssistantMarkdown,
  projectsMentionedInReply,
  scrollToUnderTheHood,
} from './assistant-reply';

const fixtureReply = 'Fixture reply.\n\n- TypeScript\n- Go\n\nSee https://cards.example.invalid.';

describe('parseAssistantReply', () => {
  it('renders the shared fixture reply as a paragraph, list, and host link', () => {
    const blocks = parseAssistantReply(fixtureReply);
    expect(blocks[0]).toEqual({
      kind: 'paragraph',
      lines: [[{ kind: 'text', text: 'Fixture reply.' }]],
    });
    expect(blocks[1]).toMatchObject({
      kind: 'list',
      items: [[{ kind: 'text', text: 'TypeScript' }], [{ kind: 'text', text: 'Go' }]],
    });
    expect(blocks[2]).toMatchObject({
      kind: 'paragraph',
      lines: [
        [
          { kind: 'text', text: 'See ' },
          {
            kind: 'link',
            href: 'https://cards.example.invalid',
            label: 'cards.example.invalid',
            external: true,
          },
          { kind: 'text', text: '.' },
        ],
      ],
    });
  });
});

describe('prepareAssistantMarkdown', () => {
  it('linkifies a bare URL and keeps trailing punctuation outside the link', () => {
    expect(prepareAssistantMarkdown('See https://whoisben.dev.')).toBe(
      'See [https://whoisben.dev](https://whoisben.dev).',
    );
  });

  it('does not linkify inside code', () => {
    expect(prepareAssistantMarkdown('Use `https://whoisben.dev` today.')).toContain(
      '`https://whoisben.dev`',
    );
  });
});

describe('parseAssistantReply markdown richness', () => {
  it('renders fenced and inline code', () => {
    const blocks = parseAssistantReply('Use `npm test`.\n\n```\nconst n = 1;\n```');
    expect(blocks[0]).toEqual({
      kind: 'paragraph',
      lines: [
        [
          { kind: 'text', text: 'Use ' },
          { kind: 'code', text: 'npm test' },
          { kind: 'text', text: '.' },
        ],
      ],
    });
    expect(blocks[1]).toEqual({ kind: 'code', text: 'const n = 1;' });
  });

  it('unwraps emphasis markers like Next unwrapDisallowed', () => {
    const blocks = parseAssistantReply('Say **hello** and _world_.');
    expect(blocks[0]).toEqual({
      kind: 'paragraph',
      lines: [[{ kind: 'text', text: 'Say hello and world.' }]],
    });
  });
});

describe('linkifyUserText', () => {
  it('linkifies URLs and Under the Hood', () => {
    expect(linkifyUserText('See https://whoisben.dev and Under the Hood.')).toEqual([
      { kind: 'text', text: 'See ' },
      {
        kind: 'link',
        href: 'https://whoisben.dev',
        label: 'whoisben.dev',
        external: true,
      },
      { kind: 'text', text: ' and ' },
      {
        kind: 'link',
        href: '#under-the-hood',
        label: 'Under the Hood',
        external: false,
      },
      { kind: 'text', text: '.' },
    ]);
  });
});

describe('scrollToUnderTheHood', () => {
  it('scrolls the section and updates the hash', () => {
    const scrollIntoView = vi.fn();
    const replaceState = vi.fn();
    const target = { scrollIntoView } as unknown as HTMLElement;
    expect(scrollToUnderTheHood({ querySelector: () => target }, { replaceState })).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(replaceState).toHaveBeenCalledWith(null, '', '#under-the-hood');
  });
});

describe('projectsMentionedInReply', () => {
  const mentioned = {
    id: 'cards.example.invalid',
    name: 'Fixture site',
    url: 'https://cards.example.invalid',
    summary: 'Fixture project card.',
  };
  const hidden = {
    id: 'other.example.invalid',
    name: 'Other site',
    url: 'https://other.example.invalid',
    summary: 'Unmentioned project.',
  };

  it('keeps only the project whose URL appears in the reply', () => {
    expect(projectsMentionedInReply(fixtureReply, [mentioned, hidden])).toEqual([mentioned]);
  });
});

describe('looksLikeUnknownAnswer', () => {
  it('recognizes a reply that admits the notes do not cover it', () => {
    expect(looksLikeUnknownAnswer('That is not in my notes.')).toBe(true);
    expect(looksLikeUnknownAnswer('I can’t remember that offhand.')).toBe(true);
  });

  it('leaves an ordinary answer alone', () => {
    expect(looksLikeUnknownAnswer('Fixture reply.')).toBe(false);
  });
});

describe('assistant reply edges', () => {
  it('returns no blocks for blank text and renders fences, lists, and inline marks', () => {
    expect(parseAssistantReply('   ')).toEqual([]);
    const fenced = parseAssistantReply('Before\n\n```ts\nconst n = 1;\n```\n\nAfter');
    expect(fenced.map((block) => block.kind)).toEqual(['paragraph', 'code', 'paragraph']);
    expect(parseAssistantReply('```\nonly').some((block) => block.kind === 'code')).toBe(true);
    expect(parseAssistantReply('```js\nconst n = 1;\n```')[0]).toMatchObject({ kind: 'code' });
    expect(parseAssistantReply(' \n```js\nconst n = 1;\n```')[0]).toMatchObject({ kind: 'code' });
    expect(parseAssistantReply('Hello\n\n \n\nThere').map((block) => block.kind)).toEqual([
      'paragraph',
      'paragraph',
    ]);
    expect(
      parseAssistantReply(
        '`code` **bold** __em__ *star* _under_ [docs](/docs) [https://example.com](https://example.com)',
      )[0],
    ).toMatchObject({ kind: 'paragraph' });
    expect(parseAssistantReply('1. one\n2. two')[0]).toMatchObject({ kind: 'list', ordered: true });
    const rich = parseAssistantReply(
      'Hello **bold** __em__ *i* _u_ `c` [https://example.com](https://example.com) [x](javascript:alert(1))',
    );
    expect(rich[0]?.kind).toBe('paragraph');
  });

  it('keeps only the first https project and follows a deeper path', () => {
    const cards = [
      { id: 'bad', name: 'Bad', url: 'not a url', summary: 's' },
      { id: 'http', name: 'Http', url: 'http://example.test/a', summary: 's' },
      { id: 'auth', name: 'Auth', url: 'https://user:pass@example.test/a', summary: 's' },
      { id: 'first', name: 'First', url: 'https://Example.test/a/', summary: 's' },
      { id: 'again', name: 'Again', url: 'https://example.test/a', summary: 's' },
    ];
    expect(
      projectsMentionedInReply(
        'See http://nope.test and https://example.test/a/deeper.',
        cards,
      ).map((card) => card.id),
    ).toEqual(['first']);
  });

  it('linkifies user text and ignores an unsafe href', () => {
    expect(linkifyUserText('')).toEqual([{ kind: 'text', text: '' }]);
    expect(linkifyUserText('See https://example.com/a).')).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'link', href: 'https://example.com/a', label: 'example.com/a', external: true },
      { kind: 'text', text: ').' },
    ]);
    expect(isSafeHref('/resume')).toBe(true);
    expect(isSafeHref('//evil.test')).toBe(false);
    expect(isSafeHref('#under-the-hood')).toBe(true);
    expect(isSafeHref('#//evil')).toBe(false);
    expect(isSafeHref('javascript:alert(1)')).toBe(false);
    expect(linkifyUserText('https://example.com/start').map((part) => part.kind)).toEqual(['link']);
    expect(linkifyUserText('Under the Hood')[0]).toMatchObject({ kind: 'link', external: false });
  });

  it('does nothing when Under the Hood is missing or cannot scroll', () => {
    expect(scrollToUnderTheHood({ querySelector: () => null }, { replaceState: () => {} })).toBe(
      false,
    );
    expect(
      scrollToUnderTheHood(
        { querySelector: () => ({}) as HTMLElement },
        { replaceState: () => {} },
      ),
    ).toBe(false);
  });
});
