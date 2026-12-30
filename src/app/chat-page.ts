// Full-page chat: transcript, streaming, and the profile rail.

import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../environments/environment';
import {
  linkifyUserText,
  looksLikeUnknownAnswer,
  parseAssistantReply,
  projectsMentionedInReply,
  scrollToUnderTheHood,
  type InlinePart,
  type ReplyBlock,
} from './assistant-reply';
import {
  ChatRequestError,
  embedOpeningMessage,
  publicChatError,
  streamChat,
  submitAskBen,
  type ChatMessage,
} from './chat-stream';
import { apiBaseFor, resolveApiBackend } from './api-backend';
import { withExperienceParams, type ExperienceParams } from './experience-url';
import {
  fetchProfile,
  normalizeAudienceId,
  openingMessageFallback,
  unavailableProfile,
  type Profile,
  type ProfileProject,
} from './profile';
import {
  formatBubbleTime,
  formatPhone,
  hostLabel,
  moreStarters,
  pathTail,
  phoneHref,
  portraitUrl,
  resumeFiles,
} from './profile-view';
import { splitReplyPrompts } from './reply-prompts';
import {
  initialSequentialReveal,
  projectCardLabel,
  sequentialShown,
  sequentialStep,
  splitProjectCardLabel,
  type SequentialRevealState,
} from './sequential-reveal';
import {
  applyThemeClass,
  clearThemeSearchParam,
  isThemeMessage,
  persistTheme,
  resolveActiveTheme,
  themeToggleLabel,
  type Theme,
} from './theme';
import { prefersReducedMotion, typingStep } from './typing-pace';
import { UnderTheHood } from './under-the-hood';

/** One bubble in the transcript. The opening greeting is not sent to the API. */
interface Turn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  localOnly: boolean;
  pending: boolean;
  at: Date;
}

/** Ask Ben button state for one assistant turn. */
type AskBenStatus = 'idle' | 'sending' | 'sent' | 'error';

/** A sidebar chip. Disabled chips render as text with “(soon)”. */
interface ProfileChip {
  label: string;
  title: string;
  href: string;
  enabled: boolean;
  tone: 'email' | 'linkedin' | 'github' | 'phone' | 'website' | 'pdf' | 'docx';
  downloadName?: string;
}

/** One project card mid-reveal after the reply body. */
interface RevealedProjectCard {
  project: ProfileProject;
  name: string;
  summary: string;
  finished: boolean;
  caretOnName: boolean;
  caretOnSummary: boolean;
}

/** One Worth asking button mid-reveal after project cards. */
interface RevealedPrompt {
  prompt: string;
  label: string;
  finished: boolean;
  typing: boolean;
}

/** Chat page for `/` and `/embed`. */
@Component({
  selector: 'app-chat-page',
  imports: [NgTemplateOutlet, UnderTheHood],
  templateUrl: './chat-page.html',
})
export class ChatPage {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly meta = inject(Meta);

  /** `/embed` is the chat-only route. The full page adds the header and sections. */
  readonly embed = this.route.snapshot.data['embed'] === true;
  private readonly audienceId = normalizeAudienceId(this.route.snapshot.queryParamMap.get('for'));
  /** `?backend=python` calls the Python API. Anything else stays on Go. */
  readonly apiBackend = resolveApiBackend(window.location.search, environment.pythonApiBaseUrl);
  private readonly apiBaseUrl = apiBaseFor(this.apiBackend, {
    go: environment.apiBaseUrl,
    python: environment.pythonApiBaseUrl,
  });
  readonly theme = signal<Theme>(resolveActiveTheme(window.location.search, localStorage));
  readonly themeLabel = computed(() => themeToggleLabel(this.theme()));
  readonly menuOpen = signal(false);
  readonly startersOpen = signal(false);
  readonly moreOpen = signal(false);
  readonly draft = signal('');
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  /** Consecutive failures of one question. Cleared when a send succeeds. */
  private failedQuestion: { content: string; count: number } | null = null;
  readonly profile = signal<Profile | null>(null);
  readonly loadError = signal<string | null>(null);
  readonly photoFailed = signal(false);
  readonly turns = signal<Turn[]>([]);
  private readonly askBenByTurn = signal<Record<string, AskBenStatus>>({});
  readonly canSend = computed(() => this.draft().trim() !== '' && !this.busy());
  readonly assistantName = computed(() => `${this.profile()?.displayName ?? 'Ben'} (AI)`);
  readonly featuredStarters = computed(() => (this.profile()?.starters ?? []).slice(0, 3));
  readonly moreQuestions = moreStarters;
  readonly mobileQuestions = computed(() => {
    const starters = this.profile()?.starters ?? [];
    return [...starters, ...moreStarters.filter((question) => !starters.includes(question))];
  });
  readonly portrait = computed(() => portraitUrl(this.profile()?.photoUrl ?? ''));
  readonly contactChips = computed(() =>
    contactChips(this.profile(), {
      theme: this.theme(),
      audienceId: this.profile()?.audience?.id || this.audienceId,
      backend: this.apiBackend,
      frontend: 'angular',
    }),
  );
  readonly resumeChips = computed(() => resumeChips());
  /** Soft edge while older messages sit above the transcript. */
  readonly fadeTop = signal(false);
  /** Soft edge while more messages sit below the transcript. */
  readonly fadeBottom = signal(false);
  private readonly transcript = viewChild<ElementRef<HTMLElement>>('transcript');
  private readonly reducedMotion = prefersReducedMotion();
  private readonly pendingFrame = signal(0);
  private readonly sectionMenu = viewChild<ElementRef<HTMLElement>>('sectionMenu');
  private readonly starterMenu = viewChild<ElementRef<HTMLElement>>('starterMenu');
  private readonly moreMenu = viewChild<ElementRef<HTMLElement>>('moreMenu');
  /** Characters revealed so far for each assistant turn. */
  private readonly revealed = signal<Record<string, number>>({});
  /** Project-card typewriter progress after the reply body finishes. */
  private readonly cardReveal = signal<Record<string, SequentialRevealState>>({});
  /** Follow-up prompt typewriter progress after project cards settle. */
  private readonly promptReveal = signal<Record<string, SequentialRevealState>>({});
  /** In-flight chat request. Aborted on a newer send or when the page tears down. */
  private abort: AbortController | null = null;

  constructor() {
    this.syncEmbedRobots();
    applyThemeClass(this.theme());
    void this.loadProfile();
    this.watchTranscriptEdges();
    this.watchTyping();
    this.watchFollowUps();
    const dots = window.setInterval(() => {
      this.pendingFrame.update((frame) => (frame + 1) % 3);
    }, 400);
    const onThemeMessage = (event: MessageEvent) => {
      if (!isThemeMessage(event.data)) {
        return;
      }
      applyThemeClass(event.data.theme);
      this.theme.set(event.data.theme);
    };
    window.addEventListener('message', onThemeMessage);
    this.destroyRef.onDestroy(() => {
      window.clearInterval(dots);
      window.removeEventListener('message', onThemeMessage);
      this.abort?.abort();
    });
  }

  pendingMark(): string {
    return '.'.repeat(this.pendingFrame() + 1);
  }

  /** `/embed` stays out of search results. The full page leaves indexing alone. */
  private syncEmbedRobots(): void {
    if (this.embed) {
      this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
      return;
    }
    this.meta.removeTag('name="robots"');
  }

  /** Escape and a click outside close the same menus as the Next.js page. */
  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') {
      return;
    }
    this.menuOpen.set(false);
    this.startersOpen.set(false);
    this.moreOpen.set(false);
  }

  @HostListener('document:mousedown', ['$event'])
  onDocumentPointerDown(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Node)) {
      return;
    }
    this.closeMenuOutside(this.sectionMenu(), target, () => this.menuOpen.set(false));
    this.closeMenuOutside(this.starterMenu(), target, () => this.startersOpen.set(false));
    this.closeMenuOutside(this.moreMenu(), target, () => this.moreOpen.set(false));
  }

  toggleTheme(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    clearThemeSearchParam();
    persistTheme(next, localStorage);
    this.theme.set(next);
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  toggleStarters(): void {
    this.startersOpen.update((open) => !open);
  }

  toggleMore(): void {
    this.moreOpen.update((open) => !open);
  }

  bubbleTime(when: Date): string {
    return formatBubbleTime(when);
  }

  /**
   * Assistant prose the visitor can see. Worth asking bullets are buttons, so
   * they stay out of the typed body. Reduced motion shows the whole body.
   */
  shownContent(turn: Turn): string {
    const body = this.replyBody(turn);
    if (turn.role !== 'assistant' || this.reducedMotion) {
      return body;
    }
    const count = this.revealed()[turn.id] ?? 0;
    return body.slice(0, Math.min(count, body.length));
  }

  /**
   * Follow-up questions after the reply and any project cards finish.
   * Each question types in one at a time, matching the Next.js client.
   */
  revealedPrompts(turn: Turn): RevealedPrompt[] {
    if (!this.replySettled(turn) || !this.cardsSettled(turn)) {
      return [];
    }
    const prompts = splitReplyPrompts(turn.content).prompts;
    if (prompts.length === 0) {
      return [];
    }
    const state = this.promptReveal()[turn.id] ?? initialSequentialReveal();
    const view = sequentialShown(prompts, state, this.reducedMotion);
    return prompts.flatMap((prompt, index) => {
      const label = view.shown[index];
      if (!label) {
        return [];
      }
      const finished = this.reducedMotion || index < state.finished;
      const typing = !finished && view.activeTyping;
      return [{ prompt, label, finished, typing }];
    });
  }

  replyBlocks(content: string): ReplyBlock[] {
    return parseAssistantReply(content);
  }

  /** User bubble parts with URLs and Under the Hood linked. */
  userParts(content: string): InlinePart[] {
    return linkifyUserText(content);
  }

  /** In-reply / user links to Under the Hood smooth-scroll like Next. */
  onReplyLinkClick(event: Event, href: string): void {
    if (href !== '#under-the-hood') {
      return;
    }
    event.preventDefault();
    scrollToUnderTheHood();
  }

  /**
   * Site cards mentioned in the reply body. Each card rises and types after the
   * reply finishes, before Worth asking buttons appear.
   */
  revealedProjectCards(turn: Turn): RevealedProjectCard[] {
    if (!this.replySettled(turn)) {
      return [];
    }
    const projects = projectsMentionedInReply(this.replyBody(turn), this.profile()?.projects ?? []);
    if (projects.length === 0) {
      return [];
    }
    const labels = projects.map((project) => projectCardLabel(project));
    const state = this.cardReveal()[turn.id] ?? initialSequentialReveal();
    const view = sequentialShown(labels, state, this.reducedMotion);
    return projects.flatMap((project, index) => {
      const visible = view.shown[index];
      const { name, summary } = splitProjectCardLabel(visible);
      if (!name) {
        return [];
      }
      const finished = this.reducedMotion || index < state.finished;
      const typing = !finished && view.activeTyping;
      const caretOnSummary = typing && visible.includes('\n');
      return [
        {
          project,
          name,
          summary,
          finished,
          caretOnName: typing && !caretOnSummary,
          caretOnSummary,
        },
      ];
    });
  }

  /** Blinking caret while the reply is still arriving or still being typed. */
  showCaret(turn: Turn): boolean {
    return turn.role === 'assistant' && (turn.pending || this.stillTyping(turn));
  }

  showAskBen(turn: Turn): boolean {
    const body = this.replyBody(turn).trim();
    return (
      turn.role === 'assistant' &&
      this.replySettled(turn) &&
      this.cardsSettled(turn) &&
      !turn.localOnly &&
      body !== '' &&
      looksLikeUnknownAnswer(body)
    );
  }

  askBenStatus(turnId: string): AskBenStatus {
    return this.askBenByTurn()[turnId] ?? 'idle';
  }

  askBenLabel(turnId: string): string {
    const status = this.askBenStatus(turnId);
    if (status === 'sending') {
      return 'Sending…';
    }
    if (status === 'error') {
      return 'Retry send to Ben';
    }
    return 'Send this question to the real Ben';
  }

  onPhotoError(): void {
    this.photoFailed.set(true);
  }

  /** Keep the fade hints in step with the scrollbar. */
  onTranscriptScroll(): void {
    this.updateScrollFades();
  }

  onDraft(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLTextAreaElement)) {
      return;
    }
    this.draft.set(target.value);
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    void this.send(this.draft());
  }

  /** Enter sends. Shift+Enter keeps the newline, because a textarea does not submit. */
  onComposerKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey) {
      return;
    }
    event.preventDefault();
    void this.send(this.draft());
  }

  retry(): void {
    const rewound = rewindForRetry(this.turns());
    if (!rewound) {
      return;
    }
    this.turns.set(rewound.remaining);
    void this.send(rewound.content);
  }

  /** Block navigation until the site card has finished typing in. */
  onProjectCardClick(event: Event, finished: boolean): void {
    if (!finished) {
      event.preventDefault();
    }
  }

  sendToBen(turnId: string): void {
    const turns = this.turns();
    const index = turns.findIndex((turn) => turn.id === turnId);
    const reply = turns[index];
    const question = [...turns.slice(0, index)]
      .reverse()
      .find((turn) => turn.role === 'user' && !turn.localOnly);
    if (!reply || !question || question.content.trim() === '') {
      return;
    }
    void this.forwardAskBen(turnId, question.content, assistantTranscriptText(reply.content));
  }

  async send(raw: string): Promise<void> {
    const content = raw.trim();
    if (!content || this.busy()) {
      return;
    }

    this.abort?.abort();
    const controller = new AbortController();
    this.abort = controller;

    const userId = crypto.randomUUID();
    const assistantId = crypto.randomUUID();
    const sentAt = new Date();
    this.draft.set('');
    this.error.set(null);
    this.busy.set(true);
    this.startersOpen.set(false);
    this.moreOpen.set(false);
    this.turns.update((turns) => [
      ...withoutTrailingUserTurn(turns),
      {
        id: userId,
        role: 'user',
        content,
        localOnly: false,
        pending: false,
        at: sentAt,
      },
      {
        id: assistantId,
        role: 'assistant',
        content: '',
        localOnly: false,
        pending: true,
        at: sentAt,
      },
    ]);

    try {
      await streamChat(
        this.apiBaseUrl,
        historyFor(this.turns(), assistantId),
        (token) => {
          this.turns.update((turns) =>
            turns.map((turn) =>
              turn.id === assistantId ? { ...turn, content: turn.content + token } : turn,
            ),
          );
        },
        { audienceId: this.audienceId, signal: controller.signal },
      );
      this.turns.update((turns) =>
        turns.map((turn) => (turn.id === assistantId ? { ...turn, pending: false } : turn)),
      );
      this.failedQuestion = null;
    } catch (error) {
      if (controller.signal.aborted) {
        // Replaced by a newer send, or the page tore down.
        this.turns.update((turns) =>
          turns.filter((turn) => turn.id !== assistantId && turn.id !== userId),
        );
        return;
      }
      const status = error instanceof ChatRequestError ? error.status : undefined;
      const previousFailure = this.failedQuestion;
      const failureCount = previousFailure?.content === content ? previousFailure.count + 1 : 1;
      this.failedQuestion = { content, count: failureCount };
      this.error.set(publicChatError(status, failureCount));
      this.turns.update((turns) => withoutFailedAssistant(turns, assistantId));
    } finally {
      if (this.abort === controller) {
        this.abort = null;
      }
      this.busy.set(false);
    }
  }

  private async forwardAskBen(turnId: string, question: string, reply: string): Promise<void> {
    this.askBenByTurn.update((current) => ({ ...current, [turnId]: 'sending' }));
    try {
      await submitAskBen(this.apiBaseUrl, { question: question.trim(), reply });
      this.askBenByTurn.update((current) => ({ ...current, [turnId]: 'sent' }));
    } catch {
      this.askBenByTurn.update((current) => ({ ...current, [turnId]: 'error' }));
    }
  }

  private watchTranscriptEdges(): void {
    effect((onCleanup) => {
      const node = this.transcript()?.nativeElement;
      if (!node) {
        return;
      }
      const observer = new ResizeObserver(() => this.updateScrollFades());
      observer.observe(node);
      onCleanup(() => observer.disconnect());
      this.updateScrollFades();
    });

    effect(() => {
      this.turns();
      this.error();
      this.revealed();
      this.cardReveal();
      this.promptReveal();
      const node = this.transcript()?.nativeElement;
      if (!node) {
        return;
      }
      queueMicrotask(() => {
        node.scrollTop = node.scrollHeight;
        this.updateScrollFades();
      });
    });
  }

  private watchTyping(): void {
    effect((onCleanup) => {
      if (this.reducedMotion) {
        return;
      }
      const revealed = this.revealed();
      const timers: number[] = [];
      for (const turn of this.turns()) {
        if (turn.role !== 'assistant') {
          continue;
        }
        const body = this.replyBody(turn);
        const step = typingStep(body, revealed[turn.id] ?? 0);
        if (!step) {
          continue;
        }
        timers.push(
          window.setTimeout(() => {
            this.revealed.update((current) => {
              const live = this.turns().find((item) => item.id === turn.id);
              if (!live) {
                return current;
              }
              const next = typingStep(this.replyBody(live), current[turn.id] ?? 0);
              if (!next) {
                return current;
              }
              return { ...current, [turn.id]: next.next };
            });
          }, step.delay),
        );
      }
      onCleanup(() => {
        for (const id of timers) {
          window.clearTimeout(id);
        }
      });
    });
  }

  /** Type project cards, then Worth asking buttons, after the reply body settles. */
  private watchFollowUps(): void {
    effect((onCleanup) => {
      if (this.reducedMotion) {
        return;
      }
      const timers: number[] = [];
      for (const turn of this.turns()) {
        if (turn.role !== 'assistant' || !this.replySettled(turn)) {
          continue;
        }
        const projects = projectsMentionedInReply(
          this.replyBody(turn),
          this.profile()?.projects ?? [],
        );
        const cardLabels = projects.map((project) => projectCardLabel(project));
        const cardState = this.cardReveal()[turn.id] ?? initialSequentialReveal();
        const cardsDone = sequentialShown(cardLabels, cardState, false).settled;

        if (!cardsDone) {
          // An unfinished card list always has a next step.
          const step = sequentialStep(cardLabels, cardState)!;
          timers.push(
            window.setTimeout(() => {
              this.cardReveal.update((current) => ({
                ...current,
                [turn.id]: step.next,
              }));
            }, step.delay),
          );
          continue;
        }

        const prompts = splitReplyPrompts(turn.content).prompts;
        const promptState = this.promptReveal()[turn.id] ?? initialSequentialReveal();
        if (sequentialShown(prompts, promptState, false).settled) {
          continue;
        }
        // An unfinished prompt list always has a next step.
        const step = sequentialStep(prompts, promptState)!;
        timers.push(
          window.setTimeout(() => {
            this.promptReveal.update((current) => ({
              ...current,
              [turn.id]: step.next,
            }));
          }, step.delay),
        );
      }
      onCleanup(() => {
        for (const id of timers) {
          window.clearTimeout(id);
        }
      });
    });
  }

  /** Prose without the Worth asking list. Hides a partial heading while streaming. */
  private replyBody(turn: Turn): string {
    if (turn.role !== 'assistant') {
      return turn.content;
    }
    return splitReplyPrompts(turn.content, { streaming: turn.pending }).body;
  }

  private replySettled(turn: Turn): boolean {
    return turn.role === 'assistant' && !turn.pending && !this.stillTyping(turn);
  }

  private cardsSettled(turn: Turn): boolean {
    const projects = projectsMentionedInReply(this.replyBody(turn), this.profile()?.projects ?? []);
    if (projects.length === 0 || this.reducedMotion) {
      return true;
    }
    const state = this.cardReveal()[turn.id] ?? initialSequentialReveal();
    return sequentialShown(
      projects.map((project) => projectCardLabel(project)),
      state,
      false,
    ).settled;
  }

  private closeMenuOutside(
    menu: ElementRef<HTMLElement> | undefined,
    target: Node,
    close: () => void,
  ): void {
    if (!menu?.nativeElement.contains(target)) {
      close();
    }
  }

  private stillTyping(turn: Turn): boolean {
    if (turn.role !== 'assistant' || this.reducedMotion) {
      return false;
    }
    return (this.revealed()[turn.id] ?? 0) < this.replyBody(turn).length;
  }

  private updateScrollFades(): void {
    const node = this.transcript()?.nativeElement;
    if (!node) {
      this.fadeTop.set(false);
      this.fadeBottom.set(false);
      return;
    }
    const fades = transcriptEdgeFades(node.scrollTop, node.scrollHeight, node.clientHeight);
    this.fadeTop.set(fades.top);
    this.fadeBottom.set(fades.bottom);
  }

  private async loadProfile(): Promise<void> {
    try {
      const profile = await fetchProfile(this.apiBaseUrl, this.audienceId, {
        production: environment.production,
      });
      this.applyLoadedProfile(profile);
    } catch (error) {
      const message = profileLoadFailure(error);
      this.loadError.set(message);
      this.applyLoadedProfile(unavailableProfile(message));
    }
  }

  /** Shared path for a live profile or the offline fallback. */
  private applyLoadedProfile(profile: Profile): void {
    this.photoFailed.set(false);
    this.profile.set(profile);
    this.turns.set([
      {
        id: 'opening',
        role: 'assistant',
        content: openingMessageFor(profile, this.embed),
        localOnly: true,
        pending: false,
        at: new Date(),
      },
    ]);
  }
}

/** Message stored when GET /api/profile fails. */
export function profileLoadFailure(error: unknown): string {
  return error instanceof Error ? error.message : 'The profile could not be loaded.';
}

/**
 * Greeting for the first bubble. An audience overlay keeps its opening on
 * `/embed` so Worth asking buttons still appear; the short embed greeting is
 * only for the default profile.
 */
export function openingMessageFor(
  profile: Pick<Profile, 'openingMessage' | 'audience'>,
  embed: boolean,
): string {
  const opening = profile.openingMessage.trim();
  if (embed && (!profile.audience || opening === '')) {
    return embedOpeningMessage;
  }
  return opening || openingMessageFallback;
}

/** Assistant text for the next request, without the tappable follow-up list. */
export function assistantTranscriptText(content: string): string {
  const body = splitReplyPrompts(content).body.trim();
  return body === '' ? content.trim() : body;
}

/**
 * Fade the transcript edges only while content is scrolled out of view.
 * A one-pixel slack matches the Next.js chat, so a rounding error does not flash the fade.
 */
export function transcriptEdgeFades(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number,
): { top: boolean; bottom: boolean } {
  const maxScroll = scrollHeight - clientHeight;
  if (maxScroll <= 1) {
    return { top: false, bottom: false };
  }
  return {
    top: scrollTop > 4,
    bottom: scrollTop < maxScroll - 4,
  };
}

/** Drop an empty failed reply. A partial reply stays so the visitor can still read it. */
export function withoutFailedAssistant(turns: readonly Turn[], assistantId: string): Turn[] {
  const assistant = turns.find((turn) => turn.id === assistantId);
  if (assistant && assistant.content.trim() !== '') {
    return turns.map((turn) => (turn.id === assistantId ? { ...turn, pending: false } : turn));
  }
  return turns.filter((turn) => turn.id !== assistantId);
}

/**
 * Drop a trailing failed user turn (no completed assistant reply) so roles
 * stay alternating when the visitor asks something new after an error.
 */
export function withoutTrailingUserTurn(turns: readonly Turn[]): Turn[] {
  const ready = turns.filter((turn) => !turn.pending);
  return ready.at(-1)?.role === 'user' ? ready.slice(0, -1) : ready;
}

/** Remove the latest visitor turn so Retry can send it again. */
export function rewindForRetry(
  turns: readonly Turn[],
): { remaining: Turn[]; content: string } | null {
  let lastUserIndex = -1;
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index];
    if (turn && turn.role === 'user' && !turn.localOnly) {
      lastUserIndex = index;
      break;
    }
  }
  if (lastUserIndex === -1) {
    return null;
  }
  const content = turns[lastUserIndex].content;
  if (content.trim() === '') {
    return null;
  }
  return { remaining: turns.slice(0, lastUserIndex), content };
}

function historyFor(turns: readonly Turn[], assistantId: string): ChatMessage[] {
  return turns
    .filter((turn) => !turn.localOnly && turn.id !== assistantId && turn.content.trim() !== '')
    .map((turn) =>
      turn.role === 'assistant'
        ? { role: turn.role, content: assistantTranscriptText(turn.content) }
        : { role: turn.role, content: turn.content },
    );
}

/** Contact rows in the same order as the Next.js sidebar. */
export function contactChips(
  profile: Profile | null,
  experience?: ExperienceParams,
): ProfileChip[] {
  if (!profile) {
    return [];
  }
  const { email, linkedin, github, phone, website } = profile.links;
  const websiteName = website ? hostLabel(website) : 'whoisben.dev';
  const websiteHref = website && experience ? withExperienceParams(website, experience) : website;
  return [
    {
      label: email || 'Email',
      title: email || 'Email',
      href: email ? `mailto:${email}` : '',
      enabled: email.trim() !== '',
      tone: 'email',
    },
    {
      label: phone ? formatPhone(phone) : 'Phone',
      title: phone ? formatPhone(phone) : 'Phone',
      href: phone ? phoneHref(phone) : '',
      enabled: phone.trim() !== '',
      tone: 'phone',
    },
    {
      label: websiteName,
      title: `${websiteName} — web résumé`,
      href: websiteHref,
      enabled: website.trim() !== '',
      tone: 'website',
    },
    {
      label: linkedin ? pathTail(linkedin) : 'LinkedIn',
      title: linkedin || 'LinkedIn',
      href: linkedin,
      enabled: linkedin.trim() !== '',
      tone: 'linkedin',
    },
    {
      label: github ? pathTail(github) : 'GitHub',
      title: github || 'GitHub',
      href: github,
      enabled: github.trim() !== '',
      tone: 'github',
    },
  ];
}

/** PDF and Word downloads shown in the résumé bar. */
export function resumeChips(): ProfileChip[] {
  return [
    {
      label: 'PDF',
      title: 'Download résumé (PDF)',
      href: resumeFiles.pdf,
      enabled: true,
      tone: 'pdf',
      downloadName: 'Benjamin_Gregg_Resume.pdf',
    },
    {
      label: 'Word',
      title: 'Download résumé (Word)',
      href: resumeFiles.word,
      enabled: true,
      tone: 'docx',
      downloadName: 'Benjamin_Gregg_Resume.docx',
    },
  ];
}
