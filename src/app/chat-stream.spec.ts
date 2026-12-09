import {
  ChatRequestError,
  embedOpeningMessage,
  publicChatError,
  parseSseBlock,
  readTokenText,
  readChatStream,
  streamChat,
  submitAskBen,
} from './chat-stream';

describe('embedOpeningMessage', () => {
  it('includes the sentence the shared suite looks for', () => {
    expect(embedOpeningMessage).toContain("You've reached Ben's digital counterpart.");
  });
});

describe('publicChatError', () => {
  it('explains a rate limit', () => {
    expect(publicChatError(429)).toContain('Too many requests');
  });

  it('explains a server failure', () => {
    expect(publicChatError(503)).toContain('our side');
  });

  it('uses a generic message otherwise', () => {
    expect(publicChatError()).toContain('unexpected');
    expect(publicChatError(400)).toContain('unexpected');
  });

  it('keeps the first-failure copy on the first miss', () => {
    expect(publicChatError(429, 1)).toBe(
      'Too many requests right now. Please wait a moment and retry.',
    );
    expect(publicChatError(500, 1)).toBe('Something went wrong on our side. Please retry.');
    expect(publicChatError(400, 1)).toBe('An unexpected error occurred. Please retry.');
  });

  it('switches copy after the same question fails again', () => {
    expect(publicChatError(429, 2)).toBe('Still too many requests. Wait a minute, then retry.');
    expect(publicChatError(500, 2)).toBe(
      "We're still having trouble on our side. Retry in a minute, or ask something else.",
    );
    expect(publicChatError(undefined, 2)).toBe(
      "This question still isn't going through. Retry, ask something else, or refresh the page.",
    );
  });
});

describe('ChatRequestError', () => {
  it('carries message, name and status', () => {
    const error = new ChatRequestError('boom', 418);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ChatRequestError');
    expect(error.message).toBe('boom');
    expect(error.status).toBe(418);
  });
});

describe('parseSseBlock', () => {
  it('reads an event name and data', () => {
    expect(parseSseBlock('event: token\ndata: {"text":"Hi"}')).toEqual({
      event: 'token',
      data: '{"text":"Hi"}',
    });
  });

  it('ignores a block with no data line', () => {
    expect(parseSseBlock('event: token')).toBeNull();
  });
});

describe('readTokenText', () => {
  it('returns the text field', () => {
    expect(readTokenText('{"text":"Fixture "}')).toBe('Fixture ');
  });

  it('returns an empty string for other payloads', () => {
    expect(readTokenText('{}')).toBe('');
    expect(readTokenText('not-json')).toBe('');
  });
});

describe('readChatStream', () => {
  it('emits token text and finishes on done', async () => {
    const body = [
      'event: token',
      'data: {"text":"Fixture "}',
      '',
      'event: token',
      'data: {"text":"reply."}',
      '',
      'event: done',
      'data: {}',
      '',
      '',
    ].join('\n');
    const tokens: string[] = [];
    await readChatStream(new Response(body, { status: 200 }), (text) => tokens.push(text));
    expect(tokens.join('')).toBe('Fixture reply.');
  });

  it('rejects a failed response', async () => {
    await expect(readChatStream(new Response('', { status: 500 }), () => {})).rejects.toThrow(
      /our side/i,
    );
  });

  it('rejects a response that has no body', async () => {
    await expect(
      readChatStream({ ok: true, status: 200, body: null } as Response, () => {}),
    ).rejects.toThrow(/unexpected/i);
  });

  it('skips a block with no data and throws on an error event', async () => {
    const ignored: string[] = [];
    const body = [
      ': keep-alive',
      '',
      'event: ping',
      'data: {}',
      '',
      'event: token',
      '',
      'event: token',
      'data: {}',
      '',
      'event: error',
      'data: {}',
      '',
    ].join('\n');
    await expect(
      readChatStream(new Response(`${body}\n`, { status: 200 }), (text) => ignored.push(text)),
    ).rejects.toThrow(/unexpected/i);
    expect(ignored).toEqual([]);
  });

  it('rejects when the stream ends without done', async () => {
    const body = 'event: token\ndata: {"text":"Hi"}\n\n';
    await expect(readChatStream(new Response(body, { status: 200 }), () => {})).rejects.toThrow(
      /unexpected/i,
    );
  });
});

describe('streamChat', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the audience id with the transcript', async () => {
    let requested = { url: '', body: '' };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        requested = { url, body: String(init?.body ?? '') };
        return new Response('event: done\ndata: {}\n\n', {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        });
      }),
    );
    await streamChat('http://127.0.0.1:8099', [{ role: 'user', content: 'Hi' }], () => {}, {
      audienceId: 'fixture-co',
    });
    expect(requested.url).toBe('http://127.0.0.1:8099/api/chat');
    expect(JSON.parse(requested.body)).toEqual({
      messages: [{ role: 'user', content: 'Hi' }],
      audience: 'fixture-co',
    });
  });

  it('omits the audience when the caller does not pass one', async () => {
    let body = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        body = String(init?.body ?? '');
        return new Response('event: done\ndata: {}\n\n', { status: 200 });
      }),
    );
    await streamChat('http://127.0.0.1:8099', [{ role: 'user', content: 'Hi' }], () => {});
    await streamChat('http://127.0.0.1:8099', [{ role: 'user', content: 'Hi' }], () => {}, {
      audienceId: '  ',
    });
    expect(JSON.parse(body)).toEqual({ messages: [{ role: 'user', content: 'Hi' }] });
  });
});

describe('submitAskBen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the question and the reply', async () => {
    let requested = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        requested = url;
        return new Response(JSON.stringify({ id: 'q1', message: 'Sent' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
    await expect(
      submitAskBen('http://127.0.0.1:8099', { question: 'Where?', reply: 'Not in my notes.' }),
    ).resolves.toEqual({ id: 'q1', message: 'Sent' });
    expect(requested).toBe('http://127.0.0.1:8099/api/ask-ben');
  });

  it('uses a visitor-safe message when the API rejects the send', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 503 })),
    );
    await expect(
      submitAskBen('http://127.0.0.1:8099', { question: 'Where?', reply: 'Not in my notes.' }),
    ).rejects.toThrow(/our side/i);
  });

  it('uses the review acknowledgement when the body is not an id and a message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })),
    );
    await expect(
      submitAskBen('http://127.0.0.1:8099', { question: 'Where?', reply: 'Not in my notes.' }),
    ).resolves.toEqual({
      id: '',
      message: 'Thanks — this was sent to Ben to review.',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('null', { status: 200 })),
    );
    await expect(
      submitAskBen('http://127.0.0.1:8099', { question: 'Where?', reply: 'Not in my notes.' }),
    ).resolves.toMatchObject({ id: '' });
  });
});
