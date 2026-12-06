import { describe, expect, it } from 'vitest';
import { splitReplyPrompts } from './reply-prompts';

describe('splitReplyPrompts', () => {
  it('leaves a reply without a prompt heading unchanged', () => {
    expect(splitReplyPrompts('  Hey — ask me anything.  ')).toEqual({
      body: 'Hey — ask me anything.',
      prompts: [],
    });
  });

  it('turns Worth asking bullets into prompts and drops that list from the body', () => {
    const message = [
      'Hey — this view is tuned for Affirm.',
      '',
      'Worth asking:',
      '• How does your backend experience map?',
      '- Tell me about safe changes at scale.',
      '* Where does partner work overlap?',
      'not a question',
      '•   ',
    ].join('\n');

    expect(splitReplyPrompts(message)).toEqual({
      body: 'Hey — this view is tuned for Affirm.',
      prompts: [
        'How does your backend experience map?',
        'Tell me about safe changes at scale.',
        'Where does partner work overlap?',
      ],
    });
  });

  it('accepts a heading at the start and Windows newlines', () => {
    expect(splitReplyPrompts('Worth asking:\r\n• First question?')).toEqual({
      body: '',
      prompts: ['First question?'],
    });
  });

  it('treats Markdown-wrapped Worth asking lines as the prompt heading', () => {
    const answer = 'I shipped the bank API.';
    const cases = [
      '**Worth asking:**',
      '__Worth asking:__',
      '*Worth asking:*',
      '_Worth asking:_',
      '`Worth asking:`',
      '### Worth asking:',
      '## **Worth asking:**',
    ];

    for (const heading of cases) {
      expect(splitReplyPrompts(`${answer}\n\n${heading}\n• What was the scale?`), heading).toEqual({
        body: answer,
        prompts: ['What was the scale?'],
      });
    }
  });

  it('strips surrounding Markdown from a bullet question', () => {
    expect(
      splitReplyPrompts('I shipped the bank API.\n\nWorth asking:\n• **What was the scale?**'),
    ).toEqual({
      body: 'I shipped the bank API.',
      prompts: ['What was the scale?'],
    });
  });

  it('does not treat ordinary Worth asking prose as a heading', () => {
    expect(splitReplyPrompts('I shipped the bank API.\nWorth asking about DynamoDB.')).toEqual({
      body: 'I shipped the bank API.\nWorth asking about DynamoDB.',
      prompts: [],
    });
  });

  it('hides a trailing partial heading while the reply is still streaming', () => {
    expect(splitReplyPrompts('I shipped the bank API.\n\nWorth ask', { streaming: true })).toEqual({
      body: 'I shipped the bank API.',
      prompts: [],
    });
    expect(splitReplyPrompts('I shipped the bank API.\nHello', { streaming: true })).toEqual({
      body: 'I shipped the bank API.\nHello',
      prompts: [],
    });
    expect(splitReplyPrompts('I shipped the bank API.\n', { streaming: true })).toEqual({
      body: 'I shipped the bank API.\n',
      prompts: [],
    });
    expect(
      splitReplyPrompts('I shipped the bank API.\nWorth asking about DynamoDB.', {
        streaming: true,
      }),
    ).toEqual({
      body: 'I shipped the bank API.\nWorth asking about DynamoDB.',
      prompts: [],
    });
    expect(
      splitReplyPrompts('I shipped the bank API.\n\n**Worth ask', { streaming: true }),
    ).toEqual({
      body: 'I shipped the bank API.',
      prompts: [],
    });
    expect(
      splitReplyPrompts('I shipped the bank API.\n\n### Worth ask', { streaming: true }),
    ).toEqual({
      body: 'I shipped the bank API.',
      prompts: [],
    });
  });

  it('keeps the answer and withholds nothing once the heading line is complete', () => {
    expect(
      splitReplyPrompts('I shipped the bank API.\n\nWorth asking:\n• What was the scale?', {
        streaming: true,
      }),
    ).toEqual({
      body: 'I shipped the bank API.',
      prompts: ['What was the scale?'],
    });
    expect(
      splitReplyPrompts('I shipped the bank API.\n\n**Worth asking:**\n• What was the scale?', {
        streaming: true,
      }),
    ).toEqual({
      body: 'I shipped the bank API.',
      prompts: ['What was the scale?'],
    });
  });
});
