import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { environment } from '../environments/environment';
import { DEVTOOLS_OPEN_EVENT, type DevtoolsProbeId } from './devtools';
import { DevtoolsPanel } from './devtools-panel';

/** Tests share one window. Keep the real location so a later file can call replaceState. */
const pageLocation = window.location;

function restorePageLocation(): void {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: pageLocation,
  });
}

describe('DevtoolsPanel', () => {
  let fixture: ComponentFixture<DevtoolsPanel>;
  let assign: Mock<(url: string | URL) => void>;

  beforeEach(async () => {
    assign = vi.fn<(url: string | URL) => void>();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, assign },
    });
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(async () => undefined) },
    });
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/');

    await TestBed.configureTestingModule({
      imports: [DevtoolsPanel],
    }).compileComponents();
    fixture = TestBed.createComponent(DevtoolsPanel);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture?.destroy();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    restorePageLocation();
  });

  function page(): DevtoolsPanel {
    return fixture.componentInstance;
  }

  it('reads the live snapshot and both switch labels', async () => {
    const panel = page();
    const snapshot = panel.snapshot();
    expect(panel.frontendAriaLabel('angular', snapshot)).toContain('Stay on');
    expect(panel.frontendAriaLabel('next', snapshot)).toContain('Switch to');
    expect(panel.backendAriaLabel('go', snapshot)).toContain('Stay on');
    expect(panel.backendAriaLabel('python', snapshot)).toContain('Switch to');
    expect(panel.apiRepo('go').name).toContain('api-go');
    expect(panel.apiRepo('python').name).toContain('api-python');
    expect(panel.pythonNote(snapshot)).toContain(snapshot.pythonApiBase);
    expect(panel.pythonNote({ ...snapshot, pythonConfigured: false })).toContain('no Python');
    expect(panel.probeDetail()).toContain('API');
    panel.probeId.set('missing' as DevtoolsProbeId);
    expect(panel.probeDetail()).toBe('');
    panel.probeId.set('health');
    window.dispatchEvent(new Event(DEVTOOLS_OPEN_EVENT));
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
    expect(document.getElementById('devtools-close')).toBeTruthy();
    panel.close();
    fixture.detectChanges();
    window.dispatchEvent(new Event(DEVTOOLS_OPEN_EVENT));
    fixture.detectChanges();
    await Promise.resolve();
    await Promise.resolve();
    expect(panel.open()).toBe(true);
    expect(document.activeElement?.id).toBe('devtools-close');

    const savedPython = environment.pythonApiBaseUrl;
    environment.pythonApiBaseUrl = '';
    panel.selectBackend('python');
    environment.pythonApiBaseUrl = savedPython;
    expect(assign).not.toHaveBeenCalled();

    const loc = window.location as Location & { href: string; search: string };
    loc.href = 'http://localhost:4200/';
    loc.search = '';
    assign.mockClear();
    panel.clearAudience();
    expect(assign).not.toHaveBeenCalled();
  });

  it('opens from the shortcut, a query, and the window event, then closes', () => {
    const panel = page();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'KeyD', ctrlKey: true, altKey: true }),
    );
    expect(panel.open()).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(panel.open()).toBe(false);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(panel.open()).toBe(false);

    const loc = window.location as Location & { search: string; href: string };
    loc.search = '?devtools=1&for=seesaw';
    loc.href = 'http://localhost/?devtools=1&for=seesaw';
    vi.spyOn(window.history, 'replaceState').mockImplementation((_state, _title, url) => {
      const next = new URL(String(url), 'http://localhost');
      loc.search = next.search;
      loc.href = next.toString();
    });
    fixture.destroy();
    fixture = TestBed.createComponent(DevtoolsPanel);
    fixture.detectChanges();
    expect(fixture.componentInstance.open()).toBe(true);
    expect(window.location.search).not.toContain('devtools');
    fixture.componentInstance.close();
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('switches frontend and backend, and applies or clears an audience', () => {
    const panel = page();
    panel.selectFrontend('angular');
    expect(assign).not.toHaveBeenCalled();
    panel.selectFrontend('next');
    expect(assign).toHaveBeenCalled();

    assign.mockClear();
    panel.selectBackend('go');
    expect(assign).not.toHaveBeenCalled();
    panel.selectBackend('python');
    expect(assign).toHaveBeenCalled();

    const submit = new Event('submit', { cancelable: true });
    panel.audienceDraft.set('!!!');
    panel.applyAudience(submit);
    expect(panel.audienceError()).toBeTruthy();
    expect(submit.defaultPrevented).toBe(true);

    panel.audienceDraft.set('');
    panel.applyAudience(submit);
    expect(panel.audienceError()).toBeNull();

    panel.audienceDraft.set('seesaw');
    panel.applyAudience(submit);
    expect(assign).toHaveBeenCalled();

    const loc = window.location as Location & { href: string };
    loc.href = 'http://localhost:4200/?for=seesaw';
    assign.mockClear();
    panel.clearAudience();
    expect(assign).toHaveBeenCalled();
  });

  it('runs a probe, copies curl, and records failures', async () => {
    const panel = page();
    panel.selectProbe('nope');
    expect(panel.probeId()).toBe('health');
    panel.selectProbe('chat');
    panel.chatMessage.set(' ');
    expect(panel.canRun()).toBe(false);
    await panel.runProbe();

    panel.chatMessage.set('Hello');
    expect(panel.canRun()).toBe(true);
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('{"ok":true}', {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    );
    await panel.runProbe();
    expect(panel.run()?.result.ok).toBe(true);
    expect(panel.summary(panel.run()!.result)).toContain('200');

    await panel.copyCurl();
    expect(panel.notice()).toBe('Copied curl.');
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    await panel.copyCurl();
    expect(panel.notice()).toContain('Could not copy');

    panel.run.set(null);
    await panel.copyCurl();
    expect(panel.notice()).toContain('Could not copy');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    await panel.runProbe();
    expect(panel.run()?.result.body).toBe('offline');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw 'offline';
      }),
    );
    await panel.runProbe();
    expect(panel.run()?.result.body).toBe('The request failed.');
  });

  it('discards a response that arrives after the run was aborted', async () => {
    const panel = page();
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        calls += 1;
        if (calls === 1) {
          return new Promise<Response>((resolve) => {
            init?.signal?.addEventListener('abort', () => {
              resolve(new Response('{}', { status: 200 }));
            });
          });
        }
        return Promise.resolve(new Response('{}', { status: 200 }));
      }),
    );
    const first = panel.runProbe();
    await Promise.resolve();
    panel.pending.set(false);
    const second = panel.runProbe();
    await first;
    await second;
    expect(panel.pending()).toBe(false);
  });

  it('asks before an ask-ben probe and ignores a run that is already pending', async () => {
    const panel = page();
    panel.selectProbe('ask-ben');
    panel.askQuestion.set('Where?');
    panel.askReply.set('Not in my notes.');
    vi.stubGlobal(
      'confirm',
      vi.fn(() => false),
    );
    await panel.runProbe();
    expect(panel.run()).toBeNull();

    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        calls += 1;
        if (calls === 1) {
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('stopped', 'AbortError'));
            });
          });
        }
        return Promise.resolve(new Response('{}', { status: 200 }));
      }),
    );
    const first = panel.runProbe();
    await Promise.resolve();
    expect(panel.pending()).toBe(true);
    await panel.runProbe();
    panel.pending.set(false);
    const second = panel.runProbe();
    await first;
    await second;
    expect(panel.pending()).toBe(false);
  });
});
