import {
  curlForProbe,
  devtoolsProbeId,
  devtoolsProbeRequest,
  devtoolsQueryOpens,
  devtoolsSnapshot,
  DEVTOOLS_OPEN_EVENT,
  DEVTOOLS_OPEN_KEY,
  hrefForAudience,
  hrefForBackend,
  hrefForFrontend,
  hrefForNextTwin,
  hrefWithHashAndUpdates,
  hrefWithUpdates,
  isAbortError,
  isDevtoolsShortcut,
  openDevtoolsPanel,
  originForUiFrontend,
  pageHrefForTwinOrigin,
  probeSummary,
  readDevtoolsOpen,
  runDevtoolsProbe,
  writeDevtoolsOpen,
  type DevtoolsProbeRequest,
} from './devtools';

const origins = {
  go: 'https://api.example.test',
  python: 'https://api.python.example.test/',
};

const page = 'https://angular.talktoben.ai/embed?for=keep#chat';

describe('devtools shortcut and query', () => {
  it('accepts Ctrl+Alt+D only', () => {
    expect(
      isDevtoolsShortcut({
        code: 'KeyD',
        ctrlKey: true,
        altKey: true,
        metaKey: false,
        shiftKey: false,
        repeat: false,
      }),
    ).toBe(true);
    expect(
      isDevtoolsShortcut({
        code: 'KeyD',
        ctrlKey: true,
        altKey: true,
        metaKey: false,
        shiftKey: true,
        repeat: false,
      }),
    ).toBe(false);
  });

  it('opens only for devtools=1', () => {
    expect(devtoolsQueryOpens('?devtools=1&for=a')).toBe(true);
    expect(devtoolsQueryOpens('?devtools=true')).toBe(false);
  });
});

describe('devtools session flag', () => {
  it('reads and writes the open flag', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    };
    expect(readDevtoolsOpen(storage)).toBe(false);
    writeDevtoolsOpen(storage, true);
    expect(readDevtoolsOpen(storage)).toBe(true);
    writeDevtoolsOpen(storage, false);
    expect(readDevtoolsOpen(storage)).toBe(false);
  });

  it('treats a blocked store as closed', () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readDevtoolsOpen(storage)).toBe(false);
    writeDevtoolsOpen(storage, true);
    writeDevtoolsOpen(null, true);
  });
});

describe('devtools navigation', () => {
  it('updates and deletes query keys without leaving the host path', () => {
    expect(hrefWithUpdates(page, { backend: 'python' })).toBe(
      '/embed?for=keep&backend=python#chat',
    );
    expect(hrefWithUpdates(page, { for: null })).toBe('/embed#chat');
  });

  it('selects backend and drops a leftover lang parameter', () => {
    expect(
      hrefForBackend('https://angular.talktoben.ai/embed?for=keep&lang=python#chat', 'go'),
    ).toBe('/embed?for=keep#chat');
    expect(
      hrefForBackend('https://angular.talktoben.ai/embed?for=keep&lang=python#chat', 'python'),
    ).toBe('/embed?for=keep&backend=python#chat');
    expect(hrefForBackend(page, 'python')).toBe('/embed?for=keep&backend=python#chat');
  });

  it('rejects an audience slug that is not valid', () => {
    expect(hrefForAudience(page, 'Seesaw')).toBe('/embed?for=seesaw#chat');
    expect(hrefForAudience(page, '123')).toBeNull();
    expect(hrefForAudience(page, '  ')).toBe('/embed#chat');
  });

  it('maps each UI twin to its production or local origin', () => {
    expect(originForUiFrontend('next', page)).toBe('https://talktoben.ai');
    expect(originForUiFrontend('angular', 'https://talktoben.ai/?backend=python')).toBe(
      'https://angular.talktoben.ai',
    );
    expect(originForUiFrontend('next', 'http://127.0.0.1:4200/')).toBe('http://127.0.0.1:3000');
    expect(originForUiFrontend('angular', 'http://localhost:3000/?for=acme')).toBe(
      'http://localhost:4200',
    );
    expect(originForUiFrontend('angular', 'not a url')).toBe('https://angular.talktoben.ai');
  });

  it('opens the twin UI with the same path and keeps the panel open', () => {
    expect(hrefForFrontend(page, 'next')).toBe(
      'https://talktoben.ai/embed?for=keep&devtools=1#chat',
    );
    expect(hrefForFrontend('http://localhost:4200/?backend=python&lang=python', 'next')).toBe(
      'http://localhost:3000/?backend=python&devtools=1',
    );
  });

  it('keeps Under the Hood hash updates on the current host', () => {
    expect(hrefWithHashAndUpdates(page, 'under-the-hood', { backend: 'python' })).toBe(
      '/embed?for=keep&backend=python#under-the-hood',
    );
  });

  it('builds a Next twin URL without forcing the developer panel open', () => {
    expect(hrefForNextTwin('https://angular.talktoben.ai/?for=acme&backend=python')).toBe(
      'https://talktoben.ai/?for=acme&backend=python',
    );
    expect(hrefForNextTwin('http://localhost:4200/?for=acme')).toBe(
      'http://localhost:3000/?for=acme',
    );
  });

  it('opens the developer panel in-place via a window event', () => {
    const events: Event[] = [];
    const onOpen = (event: Event) => events.push(event);
    window.addEventListener(DEVTOOLS_OPEN_EVENT, onOpen);
    window.sessionStorage.removeItem(DEVTOOLS_OPEN_KEY);
    openDevtoolsPanel();
    expect(window.sessionStorage.getItem(DEVTOOLS_OPEN_KEY)).toBe('open');
    expect(events).toHaveLength(1);
    window.removeEventListener(DEVTOOLS_OPEN_EVENT, onOpen);
    window.sessionStorage.removeItem(DEVTOOLS_OPEN_KEY);
  });
});

describe('devtoolsSnapshot', () => {
  it('points Python at the configured origin', () => {
    const snapshot = devtoolsSnapshot(
      'Angular.TalkToBen.ai',
      '?backend=python&for=Seesaw',
      origins,
      'https://angular.talktoben.ai/?backend=python&for=Seesaw',
    );
    expect(snapshot).toMatchObject({
      host: 'angular.talktoben.ai',
      apiBackend: 'python',
      apiBase: 'https://api.python.example.test',
      audienceId: 'seesaw',
      pythonConfigured: true,
      uiFrontend: 'angular',
      frontendLabel: 'Angular · TypeScript',
      twinFrontendOrigin: 'https://talktoben.ai',
    });
  });

  it('stays on Go when Python is not configured', () => {
    const snapshot = devtoolsSnapshot('angular.talktoben.ai', '?backend=python', {
      go: origins.go,
      python: '',
    });
    expect(snapshot.apiBackend).toBe('go');
    expect(snapshot.pythonConfigured).toBe(false);
    expect(snapshot.apiBase).toBe(origins.go);
  });

  it('ignores a leftover lang parameter', () => {
    const snapshot = devtoolsSnapshot('angular.talktoben.ai', '?lang=python', origins);
    expect(snapshot.apiBackend).toBe('go');
    expect(snapshot.apiBase).toBe(origins.go);
  });

  it('falls back to localhost when the twin origin has no page URL or host', () => {
    expect(pageHrefForTwinOrigin(undefined, 'angular.talktoben.ai')).toBe(
      'http://angular.talktoben.ai/',
    );
    expect(pageHrefForTwinOrigin('  ', '')).toBe('http://localhost/');
    expect(pageHrefForTwinOrigin('http://localhost:4200/?for=acme', '')).toBe(
      'http://localhost:4200/?for=acme',
    );
  });
});

describe('devtools probes', () => {
  const baseInput = {
    apiBase: 'https://api.example.test/',
    audienceId: 'seesaw',
    chatMessage: 'Hi',
    askQuestion: 'Gap?',
    askReply: 'Not in the notes.',
  };

  it('builds each call and skips blank text', () => {
    expect(devtoolsProbeId('chat')).toBe('chat');
    expect(devtoolsProbeId('nope')).toBeNull();
    expect(devtoolsProbeRequest({ ...baseInput, id: 'health', apiBase: 'ftp://no' })).toBeNull();
    expect(devtoolsProbeRequest({ ...baseInput, id: 'health' })?.url).toBe(
      'https://api.example.test/health',
    );
    expect(devtoolsProbeRequest({ ...baseInput, id: 'profile' })?.url).toBe(
      'https://api.example.test/api/profile?for=seesaw',
    );
    expect(devtoolsProbeRequest({ ...baseInput, id: 'chat', chatMessage: ' ' })).toBeNull();
    expect(devtoolsProbeRequest({ ...baseInput, id: 'ask-ben', askReply: '' })).toBeNull();
    expect(devtoolsProbeRequest({ ...baseInput, id: 'ask-ben', askQuestion: ' ' })).toBeNull();
    expect(devtoolsProbeRequest({ ...baseInput, id: 'profile', audienceId: '' })?.url).toBe(
      'https://api.example.test/api/profile',
    );
    const withoutAudience = devtoolsProbeRequest({ ...baseInput, id: 'chat', audienceId: ' ' });
    expect(JSON.parse(withoutAudience?.body ?? '')).toEqual({
      messages: [{ role: 'user', content: 'Hi' }],
    });
    const chat = devtoolsProbeRequest({ ...baseInput, id: 'chat' });
    expect(JSON.parse(chat?.body ?? '')).toEqual({
      messages: [{ role: 'user', content: 'Hi' }],
      audience: 'seesaw',
    });
  });

  it('omits the method flag and body for a GET', () => {
    expect(
      curlForProbe({
        id: 'health',
        method: 'GET',
        url: 'https://api.example.test/health',
        headers: {},
      }),
    ).toBe('curl.exe -sS "https://api.example.test/health"');
  });

  it('quotes a PowerShell curl command', () => {
    const request: DevtoolsProbeRequest = {
      id: 'ask-ben',
      method: 'POST',
      url: 'https://api.example.test/api/ask-ben',
      headers: { 'Content-Type': 'application/json' },
      body: `{"reply":"it's"}`,
    };
    expect(curlForProbe(request)).toBe(
      `curl.exe -sS -X POST "https://api.example.test/api/ask-ben" -H "Content-Type: application/json" -d '{"reply":"it''s"}'`,
    );
  });

  it('summarizes status and timing', () => {
    expect(
      probeSummary({
        ok: false,
        status: 0,
        elapsedMs: 12,
        method: 'GET',
        url: 'https://api.example.test/health',
        contentType: '',
        body: 'down',
        truncated: false,
      }),
    ).toBe('GET failed · 12 ms');
  });
});

describe('runDevtoolsProbe', () => {
  const request: DevtoolsProbeRequest = {
    id: 'health',
    method: 'GET',
    url: 'https://api.example.test/health',
    headers: { Accept: 'application/json' },
  };

  it('pretty-prints JSON and records elapsed time', async () => {
    let clock = 10;
    const result = await runDevtoolsProbe(
      request,
      async () =>
        new Response('{"ok":true}', {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      { now: () => (clock += 5) },
    );
    expect(result).toMatchObject({
      ok: true,
      status: 200,
      elapsedMs: 5,
      body: '{\n  "ok": true\n}',
      truncated: false,
    });
  });

  it('caps a long body and reports a network failure', async () => {
    const long = await runDevtoolsProbe(request, async () => new Response('abcdef'), {
      maxChars: 3,
    });
    expect(long.truncated).toBe(true);
    expect(long.body).toBe('abc\n… truncated');

    const failed = await runDevtoolsProbe(request, async () => {
      throw new Error('offline');
    });
    expect(failed).toMatchObject({ ok: false, status: 0, body: 'offline' });

    const empty = await runDevtoolsProbe(request, async () => new Response('  '));
    expect(empty.body).toBe('(empty body)');

    const text = await runDevtoolsProbe(request, async () => new Response('not-json'));
    expect(text.body).toBe('not-json');
  });

  it('rethrows an abort and a failed body read', async () => {
    await expect(
      runDevtoolsProbe(request, async () => {
        throw new DOMException('stopped', 'AbortError');
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });

    const unreadable = await runDevtoolsProbe(request, async () => {
      return {
        ok: false,
        status: 500,
        headers: { get: () => 'text/plain' },
        text: async () => {
          throw new Error('cut off');
        },
      } as unknown as Response;
    });
    expect(unreadable.body).toBe('cut off');
    expect(isAbortError(new DOMException('stopped', 'AbortError'))).toBe(true);
    expect(isAbortError(new Error('other'))).toBe(false);

    await expect(
      runDevtoolsProbe(request, async () => {
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          text: async () => {
            throw new DOMException('stopped', 'AbortError');
          },
        } as unknown as Response;
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });

    const unnamed = await runDevtoolsProbe(request, async () => {
      throw 'offline';
    });
    expect(unnamed.body).toBe('The request failed.');
  });

  it('does nothing when window is missing', () => {
    const saved = globalThis.window;
    vi.stubGlobal('window', undefined);
    try {
      openDevtoolsPanel();
    } finally {
      vi.stubGlobal('window', saved);
    }
  });
});
