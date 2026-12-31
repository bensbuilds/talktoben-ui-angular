import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { ChatPage } from './chat-page';
import { profileFallback, type Profile } from './profile';
import { THEME_MESSAGE_TYPE } from './theme';

const project = {
  id: 'site',
  name: 'Fixture',
  url: 'https://fixture.example.invalid/app',
  summary: 'A fixture site.',
};

const loadedProfile: Profile = {
  ...profileFallback,
  openingMessage: 'Hi',
  starters: ['What is your experience?'],
  projects: [project],
  links: {
    ...profileFallback.links,
    email: 'ben@example.invalid',
    phone: '5551234567',
  },
};

class ResizeObserverStub {
  constructor(private readonly callback: ResizeObserverCallback) {}

  observe(): void {
    this.callback([], this as unknown as ResizeObserver);
  }

  unobserve(): void {}
  disconnect(): void {}
}

function sse(text: string): Response {
  return new Response(
    `event: token\ndata: ${JSON.stringify({ text })}\n\nevent: done\ndata: {}\n\n`,
    { status: 200 },
  );
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Fake timers hold fetch and stream reads until time advances. Step zero-delay timers until `ready`. */
async function flushFakeTimers(ready: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 40 && !ready(); attempt += 1) {
    await vi.advanceTimersByTimeAsync(0);
  }
}

describe('ChatPage', () => {
  let fixture: ComponentFixture<ChatPage>;

  async function mount(options?: {
    embed?: boolean;
    audience?: string | null;
    profile?: Profile;
    reducedMotion?: boolean;
    onFetch?: (url: string, init?: RequestInit) => Promise<Response> | Response;
  }): Promise<ChatPage> {
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    if (options?.reducedMotion) {
      vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({ matches: true })),
      );
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (options?.onFetch) {
          return options.onFetch(url, init);
        }
        if (url.includes('/api/profile')) {
          return json(options?.profile ?? loadedProfile);
        }
        if (url.includes('/api/chat')) {
          return sse('Noted.');
        }
        return json({ id: 'q1', message: 'Sent' });
      }),
    );

    await TestBed.configureTestingModule({
      imports: [ChatPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { embed: options?.embed === true },
              queryParamMap: {
                get: (key: string) => (key === 'for' ? (options?.audience ?? null) : null),
              },
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChatPage);
    const created = fixture.componentInstance;
    created.onTranscriptScroll();
    expect(created.assistantName()).toContain('Ben');
    expect(created.mobileQuestions().length).toBeGreaterThan(0);
    expect(created.featuredStarters()).toEqual([]);
    expect(created.contactChips()).toEqual([]);
    expect(created.portrait()).toBe('');
    created.retry();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await vi.waitFor(() => {
      expect(fixture.componentInstance.profile()).toBeTruthy();
    });
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  afterEach(() => {
    fixture?.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('loads the profile and toggles the page chrome', async () => {
    const page = await mount({ audience: 'fixture-co' });
    expect(page.embed).toBe(false);
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-region="brand"]')?.getAttribute('href')).toBe(
      '#top',
    );
    expect(fixture.nativeElement.querySelector('#top')).toBeTruthy();
    expect(page.profile()?.displayName).toBe('Ben');
    expect(page.assistantName()).toBe('Ben (AI)');
    expect(document.querySelector('[data-region="profile-name"]')?.textContent?.trim()).toBe(
      'Benjamin Gregg',
    );
    expect(page.featuredStarters()).toEqual(['What is your experience?']);
    expect(page.mobileQuestions().length).toBeGreaterThan(0);
    expect(page.portrait()).toContain('portrait');
    expect(page.contactChips().some((chip) => chip.enabled)).toBe(true);
    expect(page.resumeChips()).toHaveLength(2);
    expect(page.turns()[0]?.content).toBe('Hi');
    expect(page.pendingMark()).toMatch(/^\.{1,3}$/);
    expect(page.bubbleTime(new Date('2026-12-08T20:26:00'))).toMatch(/\d/);
    expect(page.canSend()).toBe(false);

    page.toggleMenu();
    page.toggleStarters();
    page.toggleMore();
    expect(page.menuOpen()).toBe(true);
    page.closeMenu();
    expect(page.menuOpen()).toBe(false);
    page.onDocumentKeydown(new KeyboardEvent('keydown', { key: 'a' }));
    page.toggleMenu();
    page.onDocumentKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(page.menuOpen()).toBe(false);

    page.toggleMenu();
    fixture.detectChanges();
    const menu = fixture.nativeElement.querySelector('.section-menu') as HTMLElement;
    menu.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(page.menuOpen()).toBe(true);
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(page.menuOpen()).toBe(false);
    page.onDocumentPointerDown({ target: null } as unknown as MouseEvent);

    page.toggleTheme();
    page.toggleTheme();
    expect(page.theme()).toBe('dark');
    expect(page.themeLabel()).toContain('light');
    window.dispatchEvent(
      new MessageEvent('message', { data: { type: THEME_MESSAGE_TYPE, theme: 'light' } }),
    );
    window.dispatchEvent(new MessageEvent('message', { data: { nope: true } }));
    expect(page.theme()).toBe('light');

    page.onPhotoError();
    expect(page.photoFailed()).toBe(true);
    page.onTranscriptScroll();
    page.onDraft({ target: document.createElement('div') } as unknown as Event);
    const area = document.createElement('textarea');
    area.value = '  Hello';
    page.onDraft({ target: area } as unknown as Event);
    expect(page.draft()).toBe('  Hello');
    expect(page.canSend()).toBe(true);

    const shiftEnter = new KeyboardEvent('keydown', {
      key: 'Enter',
      shiftKey: true,
      cancelable: true,
    });
    page.onComposerKeydown(shiftEnter);
    expect(shiftEnter.defaultPrevented).toBe(false);
    page.onComposerKeydown(new KeyboardEvent('keydown', { key: 'a' }));
  });

  it('types the opening, then sends, retries, and forwards an unknown answer', async () => {
    const calls: { url: string; body: string }[] = [];
    let chatStatus = 200;
    let askFails = false;
    const page = await mount({
      audience: 'fixture-co',
      onFetch: (url, init) => {
        calls.push({ url, body: String(init?.body ?? '') });
        if (url.includes('/api/profile')) {
          return json(loadedProfile);
        }
        if (url.includes('/api/ask-ben')) {
          if (askFails) {
            return new Response('', { status: 500 });
          }
          return json({ id: 'q1', message: 'Sent' });
        }
        if (chatStatus >= 500) {
          return new Response('', { status: chatStatus });
        }
        return sse(
          'That is not in my notes. See https://fixture.example.invalid/app\n\nWorth asking:\n• Why this stack?',
        );
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(page.shownContent(page.turns()[0])).toBe('Hi');

    await page.send('   ');
    expect(page.busy()).toBe(false);

    chatStatus = 500;
    await page.send('Hello');
    expect(page.error()).toBeTruthy();
    await page.send('Hello');
    expect(page.error()).toMatch(/still/i);
    page.retry();
    await fixture.whenStable();
    await Promise.resolve();

    chatStatus = 200;
    await page.send('Something else');
    const assistant = [...page.turns()].reverse().find((turn) => turn.role === 'assistant');
    expect(assistant).toBeTruthy();
    expect(page.replyBlocks(assistant?.content ?? '').length).toBeGreaterThan(0);
    expect(page.userParts('See Under the Hood').some((part) => part.kind === 'link')).toBe(true);

    const hood = new Event('click', { cancelable: true });
    page.onReplyLinkClick(hood, 'https://example.com');
    expect(hood.defaultPrevented).toBe(false);
    const section = document.createElement('div');
    section.id = 'under-the-hood';
    section.scrollIntoView = () => {};
    document.body.append(section);
    const jump = new Event('click', { cancelable: true });
    page.onReplyLinkClick(jump, '#under-the-hood');
    expect(jump.defaultPrevented).toBe(true);
    section.remove();

    const blocked = new Event('click', { cancelable: true });
    page.onProjectCardClick(blocked, false);
    expect(blocked.defaultPrevented).toBe(true);
    page.onProjectCardClick(new Event('click', { cancelable: true }), true);

    page.sendToBen('missing');
    if (assistant) {
      askFails = true;
      page.sendToBen(assistant.id);
      await vi.waitFor(() => {
        expect(page.askBenStatus(assistant.id)).toBe('error');
      });
      expect(page.askBenLabel(assistant.id)).toContain('Retry');
      askFails = false;
      page.sendToBen(assistant.id);
      await vi.waitFor(() => {
        expect(page.askBenStatus(assistant.id)).toBe('sent');
      });
      expect(page.askBenLabel('other')).toContain('real Ben');
    }

    const submit = new Event('submit', { cancelable: true });
    page.draft.set('From the form');
    page.onSubmit(submit);
    expect(submit.defaultPrevented).toBe(true);
    await fixture.whenStable();
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    page.draft.set('From enter');
    page.onComposerKeydown(enter);
    expect(enter.defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(
      calls.some((call) => call.url.includes('/api/chat') && call.body.includes('fixture-co')),
    ).toBe(true);
  });

  it('shows settled cards and prompts when motion is reduced', async () => {
    const page = await mount({ embed: true, reducedMotion: true });
    expect(page.embed).toBe(true);
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, nofollow',
    );
    const at = new Date('2026-12-08T20:26:00');
    page.turns.set([
      {
        id: 'user',
        role: 'user',
        content: '   ',
        localOnly: false,
        pending: false,
        at,
      },
      {
        id: 'answer',
        role: 'assistant',
        content:
          'That is not in my notes. See https://fixture.example.invalid/app\n\nWorth asking:\n• Why this stack?',
        localOnly: false,
        pending: false,
        at,
      },
    ]);
    fixture.detectChanges();
    expect(page.shownContent(page.turns()[0])).toBe('   ');
    expect(page.revealedProjectCards(page.turns()[0])).toEqual([]);
    const answer = page.turns()[1];
    expect(page.shownContent(answer)).toContain('not in my notes');
    expect(page.revealedProjectCards(answer).length).toBeGreaterThan(0);
    expect(page.revealedPrompts(answer).length).toBeGreaterThan(0);
    expect(page.showAskBen(answer)).toBe(true);
    expect(page.showCaret(answer)).toBe(false);
    page.sendToBen(answer.id);
    expect(page.askBenStatus(answer.id)).toBe('idle');

    page.turns.set([
      {
        id: 'pending',
        role: 'assistant',
        content: '',
        localOnly: false,
        pending: true,
        at,
      },
    ]);
    expect(page.showCaret(page.turns()[0])).toBe(true);
    expect(page.revealedProjectCards(page.turns()[0])).toEqual([]);
    expect(page.revealedPrompts(page.turns()[0])).toEqual([]);
    expect(page.shownContent(page.turns()[0])).toBe('');
  });

  it('uses the offline profile when the API throws, and aborts a replaced send', async () => {
    let profileThrows: unknown = 'down';
    let chatCalls = 0;
    const page = await mount({
      onFetch: (url, init) => {
        if (url.includes('/api/profile')) {
          if (profileThrows instanceof Error || typeof profileThrows === 'string') {
            throw profileThrows;
          }
          return json(loadedProfile);
        }
        chatCalls += 1;
        if (chatCalls === 1) {
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('stopped', 'AbortError'));
            });
          });
        }
        return sse('Hi');
      },
    });
    expect(page.loadError()).toBeTruthy();
    expect(page.profile()?.summary).toBeTruthy();

    const first = page.send('one');
    await Promise.resolve();
    page.busy.set(false);
    const second = page.send('two');
    await first;
    await second;
    expect(page.busy()).toBe(false);
    expect(page.turns().some((turn) => turn.content === 'two')).toBe(true);
  });

  it('types project cards and follow-up prompts, and keeps a partial reply', async () => {
    // Real time still moves, so an awaited stream read is not stuck behind a faked timer.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/profile')) {
          return json(loadedProfile);
        }
        return new Response(
          'event: token\ndata: {"text":"Partial"}\n\nevent: error\ndata: {}\n\n',
          {
            status: 200,
          },
        );
      }),
    );
    await TestBed.configureTestingModule({
      imports: [ChatPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { embed: false },
              queryParamMap: { get: () => null },
            },
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ChatPage);
    fixture.detectChanges();
    await flushFakeTimers(() => fixture.componentInstance.profile() != null);
    const page = fixture.componentInstance;
    expect(page.profile()).toBeTruthy();
    const at = new Date('2026-12-08T20:26:00');
    page.turns.set([
      {
        id: 'answer',
        role: 'assistant',
        content: 'See https://fixture.example.invalid/app\n\nWorth asking:\n• A',
        localOnly: false,
        pending: false,
        at,
      },
    ]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(page.revealedProjectCards(page.turns()[0]).length).toBeGreaterThan(0);
    expect(page.revealedPrompts(page.turns()[0]).some((item) => item.finished)).toBe(true);
    expect(page.pendingMark().length).toBeGreaterThan(0);

    await page.send('Hello');
    expect(page.turns().some((turn) => turn.content === 'Partial')).toBe(true);

    let release: (response: Response) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            release = resolve;
          }),
      ),
    );
    const assistant = page.turns().find((turn) => turn.content === 'Partial');
    expect(assistant).toBeTruthy();
    if (assistant) {
      page.turns.set([
        {
          id: 'user',
          role: 'user',
          content: 'Where?',
          localOnly: false,
          pending: false,
          at,
        },
        assistant,
      ]);
      page.sendToBen(assistant.id);
      expect(page.askBenLabel(assistant.id)).toBe('Sending…');
      release(json({ id: 'q1', message: 'Sent' }));
      await flushFakeTimers(() => page.askBenStatus(assistant.id) === 'sent');
      expect(page.askBenStatus(assistant.id)).toBe('sent');
    }
  });

  it('records a profile error message and a non-HTTP chat failure', async () => {
    const page = await mount({
      onFetch: (url) => {
        if (url.includes('/api/profile')) {
          throw new Error('profile down');
        }
        throw new TypeError('network');
      },
    });
    expect(page.loadError()).toMatch(/did not respond/);
    await page.send('Hello');
    expect(page.error()).toMatch(/unexpected/i);
  });

  it('treats a settled reply with no projects as having no cards', async () => {
    const page = await mount({ profile: { ...profileFallback, openingMessage: 'Hi' } });
    page.turns.set([
      {
        id: 'answer',
        role: 'assistant',
        content: '',
        localOnly: false,
        pending: false,
        at: new Date('2026-12-08T20:26:00'),
      },
    ]);
    await Promise.resolve();
    expect(page.revealedProjectCards(page.turns()[0])).toEqual([]);
  });

  it('settles prompts when the profile has no project cards', async () => {
    const page = await mount({
      profile: { ...profileFallback, openingMessage: 'Hi' },
      reducedMotion: true,
    });
    const at = new Date('2026-12-08T20:26:00');
    page.turns.set([
      {
        id: 'answer',
        role: 'assistant',
        content: 'Hello\n\nWorth asking:\n• Why?',
        localOnly: false,
        pending: false,
        at,
      },
    ]);
    expect(page.revealedProjectCards(page.turns()[0])).toEqual([]);
    expect(page.revealedPrompts(page.turns()[0]).length).toBeGreaterThan(0);
  });

  it('ignores a typing tick for a finished or removed turn', async () => {
    const realSetTimeout = window.setTimeout.bind(window);
    const captured: Array<() => void> = [];
    vi.stubGlobal('setTimeout', ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
      if (typeof handler === 'function' && timeout === 28) {
        captured.push(() => {
          handler(...args);
        });
      }
      return realSetTimeout(handler, timeout, ...args);
    }) as typeof setTimeout);
    const page = await mount();
    expect(captured.length).toBeGreaterThan(0);
    const tick = captured[0];
    tick();
    tick();
    page.turns.set([]);
    tick();
  });

  it('skips transcript fades when the view has no transcript', async () => {
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(loadedProfile)),
    );
    TestBed.overrideComponent(ChatPage, { set: { template: '<div></div>' } });
    await TestBed.configureTestingModule({
      imports: [ChatPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { data: {}, queryParamMap: { get: () => null } },
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ChatPage);
    fixture.componentInstance.onTranscriptScroll();
    expect(fixture.componentInstance.fadeTop()).toBe(false);
    fixture.detectChanges();
    await Promise.resolve();
  });

  it('drops an in-flight send when the page is destroyed', async () => {
    const page = await mount({
      onFetch: (url, init) => {
        if (url.includes('/api/profile')) {
          return json(loadedProfile);
        }
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('stopped', 'AbortError'));
          });
        });
      },
    });
    const pending = page.send('hello');
    await Promise.resolve();
    fixture.destroy();
    await pending;
    expect(page.busy()).toBe(false);
  });
});
