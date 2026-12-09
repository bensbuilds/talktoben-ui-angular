// Hidden panel for switching the API twin and probing endpoints.

import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { environment } from '../environments/environment';
import {
  DEVTOOLS_OPEN_EVENT,
  DEVTOOLS_PROBES,
  DEVTOOLS_QUERY_PARAM,
  UI_FRONTEND_DETAILS,
  UI_FRONTEND_LABELS,
  curlForProbe,
  devtoolsProbeId,
  devtoolsProbeRequest,
  devtoolsQueryOpens,
  devtoolsSnapshot,
  hrefForAudience,
  hrefForBackend,
  hrefForFrontend,
  hrefWithUpdates,
  isAbortError,
  isDevtoolsShortcut,
  probeSummary,
  readDevtoolsOpen,
  runDevtoolsProbe,
  writeDevtoolsOpen,
  type DevtoolsProbeId,
  type DevtoolsProbeResult,
  type DevtoolsSnapshot,
  type UiFrontend,
} from './devtools';
import type { ApiBackend } from './api-backend';

const AUDIENCE_ERROR =
  'Use a slug that starts with a letter and contains only letters, digits, and hyphens.';

const REPOS = {
  ui: 'https://github.com/bensbuilds/talktoben-ui-angular',
  openapi: 'https://github.com/bensbuilds/talktoben-openapi',
  go: 'https://github.com/bensbuilds/talktoben-api-go',
  python: 'https://github.com/bensbuilds/talktoben-api-python',
} as const;

interface ProbeRun {
  result: DevtoolsProbeResult;
  curl: string;
}

/**
 * Hidden developer panel for switching the UI twin, API language, audience, and trying API calls.
 * Open with Ctrl+Alt+D, `openDevtoolsPanel()`, or once via `?devtools=1` (then stripped from the URL).
 */
@Component({
  selector: 'app-devtools-panel',
  templateUrl: './devtools-panel.html',
})
export class DevtoolsPanel {
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private abort: AbortController | null = null;

  readonly open = signal(false);
  readonly probes = DEVTOOLS_PROBES;
  readonly audienceDraft = signal('');
  readonly audienceError = signal<string | null>(null);
  readonly probeId = signal<DevtoolsProbeId>('health');
  readonly chatMessage = signal('What is your current tech stack?');
  readonly askQuestion = signal('');
  readonly askReply = signal('');
  readonly pending = signal(false);
  readonly run = signal<ProbeRun | null>(null);
  readonly notice = signal<string | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.restoreOpen();
      const onOpenRequest = () => this.setOpen(true);
      window.addEventListener(DEVTOOLS_OPEN_EVENT, onOpenRequest);
      destroyRef.onDestroy(() => {
        window.removeEventListener(DEVTOOLS_OPEN_EVENT, onOpenRequest);
      });
    });
    effect(() => {
      if (!this.open()) {
        return;
      }
      const button = this.closeButton();
      queueMicrotask(() => button?.nativeElement.focus());
    });
    destroyRef.onDestroy(() => this.abort?.abort());
  }

  readonly frontendLabels = UI_FRONTEND_LABELS;
  readonly frontendDetails = UI_FRONTEND_DETAILS;

  snapshot(): DevtoolsSnapshot {
    return devtoolsSnapshot(
      window.location.hostname,
      window.location.search,
      {
        go: environment.apiBaseUrl,
        python: environment.pythonApiBaseUrl,
      },
      window.location.href,
    );
  }

  probeDetail(): string {
    return this.probes.find((probe) => probe.id === this.probeId())?.detail ?? '';
  }

  canRun(): boolean {
    return this.currentRequest() !== null && !this.pending();
  }

  frontendAriaLabel(frontend: UiFrontend, snapshot: DevtoolsSnapshot): string {
    const name = UI_FRONTEND_LABELS[frontend];
    return snapshot.uiFrontend === frontend
      ? `Stay on ${name} frontend`
      : `Switch to ${name} frontend`;
  }

  backendAriaLabel(backend: ApiBackend, snapshot: DevtoolsSnapshot): string {
    const name = backend === 'go' ? 'Go' : 'Python';
    return snapshot.apiBackend === backend
      ? `Stay on ${name} backend`
      : `Switch to ${name} backend`;
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (isDevtoolsShortcut(event)) {
      event.preventDefault();
      this.setOpen(!this.open());
      return;
    }
    if (event.key === 'Escape' && this.open()) {
      this.setOpen(false);
    }
  }

  close(): void {
    this.setOpen(false);
  }

  selectFrontend(frontend: UiFrontend): void {
    if (frontend === this.snapshot().uiFrontend) {
      return;
    }
    writeDevtoolsOpen(window.sessionStorage, true);
    window.location.assign(hrefForFrontend(window.location.href, frontend));
  }

  selectBackend(backend: ApiBackend): void {
    const snapshot = this.snapshot();
    if (backend === 'python' && !snapshot.pythonConfigured) {
      return;
    }
    const next = hrefForBackend(window.location.href, backend);
    if (next === hrefWithUpdates(window.location.href, {})) {
      return;
    }
    writeDevtoolsOpen(window.sessionStorage, true);
    window.location.assign(next);
  }

  applyAudience(event: Event): void {
    event.preventDefault();
    const next = hrefForAudience(window.location.href, this.audienceDraft());
    if (next === null) {
      this.audienceError.set(AUDIENCE_ERROR);
      return;
    }
    this.audienceError.set(null);
    if (next === hrefWithUpdates(window.location.href, {})) {
      return;
    }
    writeDevtoolsOpen(window.sessionStorage, true);
    window.location.assign(next);
  }

  clearAudience(): void {
    this.audienceDraft.set('');
    this.audienceError.set(null);
    const next = hrefForAudience(window.location.href, '');
    if (next === null || next === hrefWithUpdates(window.location.href, {})) {
      return;
    }
    writeDevtoolsOpen(window.sessionStorage, true);
    window.location.assign(next);
  }

  selectProbe(value: string): void {
    const next = devtoolsProbeId(value);
    if (next) {
      this.probeId.set(next);
    }
  }

  async runProbe(): Promise<void> {
    const request = this.currentRequest();
    if (!request || this.pending()) {
      return;
    }
    if (
      request.id === 'ask-ben' &&
      !window.confirm('This emails the question and reply to Ben. Send them?')
    ) {
      return;
    }
    this.abort?.abort();
    const controller = new AbortController();
    this.abort = controller;
    const curl = curlForProbe(request);
    this.pending.set(true);
    this.notice.set(null);
    try {
      const result = await runDevtoolsProbe(request, fetch, { signal: controller.signal });
      if (!controller.signal.aborted) {
        this.run.set({ result, curl });
      }
    } catch (error) {
      if (!isAbortError(error) && !controller.signal.aborted) {
        this.run.set({
          curl,
          result: {
            ok: false,
            status: 0,
            elapsedMs: 0,
            method: request.method,
            url: request.url,
            contentType: '',
            body: error instanceof Error ? error.message : 'The request failed.',
            truncated: false,
          },
        });
      }
    } finally {
      if (this.abort === controller) {
        this.abort = null;
        this.pending.set(false);
      }
    }
  }

  async copyCurl(): Promise<void> {
    const current = this.run();
    if (!current) {
      return;
    }
    try {
      await navigator.clipboard.writeText(current.curl);
      this.notice.set('Copied curl.');
    } catch {
      this.notice.set('Could not copy. Select the command from the response and copy it manually.');
    }
  }

  summary(result: DevtoolsProbeResult): string {
    return probeSummary(result);
  }

  apiRepo(backend: ApiBackend): { href: string; name: string } {
    return backend === 'python'
      ? { href: REPOS.python, name: 'talktoben-api-python' }
      : { href: REPOS.go, name: 'talktoben-api-go' };
  }

  readonly uiRepo = REPOS.ui;
  readonly openapiRepo = REPOS.openapi;

  pythonNote(snapshot: DevtoolsSnapshot): string {
    if (!snapshot.pythonConfigured) {
      return 'This build has no Python API URL.';
    }
    return `Reloads this page and calls ${snapshot.pythonApiBase}.`;
  }

  private currentRequest() {
    return devtoolsProbeRequest({
      id: this.probeId(),
      apiBase: this.snapshot().apiBase,
      audienceId: this.snapshot().audienceId,
      chatMessage: this.chatMessage(),
      askQuestion: this.askQuestion(),
      askReply: this.askReply(),
    });
  }

  private setOpen(open: boolean): void {
    writeDevtoolsOpen(window.sessionStorage, open);
    this.open.set(open);
  }

  private restoreOpen(): void {
    const search = window.location.search;
    const fromQuery = devtoolsQueryOpens(search);
    if (fromQuery || readDevtoolsOpen(window.sessionStorage)) {
      this.audienceDraft.set(this.snapshot().audienceId);
      this.setOpen(true);
    }
    if (fromQuery) {
      window.history.replaceState(
        null,
        '',
        hrefWithUpdates(window.location.href, { [DEVTOOLS_QUERY_PARAM]: null }),
      );
    }
  }
}
