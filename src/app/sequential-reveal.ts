// Type a sequence of labels one character at a time.

import { typingStep } from './typing-pace';

/** Progress through a list of labels typed one after another. */
export type SequentialRevealState = {
  /** How many labels have fully typed out. */
  finished: number;
  /** Characters revealed in the active label. */
  count: number;
};

/** Start of a sequential reveal. */
export function initialSequentialReveal(): SequentialRevealState {
  return { finished: 0, count: 0 };
}

/**
 * Visible text for each label. Labels that have not started yet are empty so
 * the template can skip them. Reduced motion shows every label at once.
 */
export function sequentialShown(
  labels: readonly string[],
  state: SequentialRevealState,
  reduced: boolean,
): { shown: string[]; activeTyping: boolean; settled: boolean } {
  if (labels.length === 0) {
    return { shown: [], activeTyping: false, settled: true };
  }
  if (reduced) {
    return { shown: [...labels], activeTyping: false, settled: true };
  }
  const settled = state.finished >= labels.length;
  const shown = labels.map((label, index) => {
    if (index < state.finished) {
      return label;
    }
    if (index === state.finished) {
      return label.slice(0, Math.min(state.count, label.length));
    }
    return '';
  });
  const active = settled ? '' : (labels[state.finished] ?? '');
  return {
    shown,
    activeTyping: !settled && state.count < active.length,
    settled,
  };
}

/**
 * Advance one typing step, or move to the next label when the current one
 * finishes. Returns null when every label is done.
 */
export function sequentialStep(
  labels: readonly string[],
  state: SequentialRevealState,
): { next: SequentialRevealState; delay: number } | null {
  if (state.finished >= labels.length) {
    return null;
  }
  const label = labels[state.finished] ?? '';
  const step = typingStep(label, state.count);
  if (step) {
    return { next: { finished: state.finished, count: step.next }, delay: step.delay };
  }
  return { next: { finished: state.finished + 1, count: 0 }, delay: 0 };
}

/** Name, then summary, so a site card types as one label. */
export function projectCardLabel(project: { name: string; summary: string }): string {
  return `${project.name}\n${project.summary}`;
}

/** Split a card label back into name and summary lines. */
export function splitProjectCardLabel(label: string): { name: string; summary: string } {
  const newline = label.indexOf('\n');
  if (newline === -1) {
    return { name: label, summary: '' };
  }
  return { name: label.slice(0, newline), summary: label.slice(newline + 1) };
}
