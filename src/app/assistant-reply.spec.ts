import {
  looksLikeUnknownAnswer,
  parseAssistantReply,
  prepareAssistantMarkdown,
  projectsMentionedInReply,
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
