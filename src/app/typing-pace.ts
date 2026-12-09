// Delays between characters while a reply is typed out.

const PUNCTUATION = /[.,!?;:]/;

/** Milliseconds before the next typed step. Line breaks and punctuation wait longer. */
export function typingDelay(char: string): number {
  if (char === '\n') {
    return 140;
  }
  if (PUNCTUATION.test(char)) {
    return 90;
  }
  return char === ' ' ? 32 : 28;
}

/**
 * Advance a typewriter one step.
 * Ordinary characters move two at a time. Spaces, line breaks, and punctuation move one.
 * Returns null once `count` has reached the end of `text`.
 */
export function typingStep(text: string, count: number): { next: number; delay: number } | null {
  if (count >= text.length) {
    return null;
  }
  const nextChar = text.charAt(count);
  const isPause = nextChar === '\n' || PUNCTUATION.test(nextChar);
  const step = isPause || nextChar === ' ' ? 1 : 2;
  return { next: Math.min(count + step, text.length), delay: typingDelay(nextChar) };
}

/** True when the visitor asked the browser to limit animation. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
