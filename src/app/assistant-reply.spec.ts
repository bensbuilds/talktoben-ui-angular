import { vi } from 'vitest';
import {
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
    expect(
      scrollToUnderTheHood(
        { querySelector: () => target },
        { replaceState },
      ),
    ).toBe(true);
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
