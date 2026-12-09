import { prefersReducedMotion, typingDelay, typingStep } from './typing-pace';

describe('typingStep', () => {
  it('reveals two ordinary characters after 28ms', () => {
    expect(typingStep('Hi', 0)).toEqual({ next: 2, delay: 28 });
    expect(typingDelay('H')).toBe(28);
  });

  it('reveals one character for a space, a line break, and punctuation', () => {
    expect(typingStep('Hi there', 2)).toEqual({ next: 3, delay: 32 });
    expect(typingStep('Hi\nGo', 2)).toEqual({ next: 3, delay: 140 });
    expect(typingStep('Hi.', 2)).toEqual({ next: 3, delay: 90 });
  });

  it('stops at the end of the reply', () => {
    expect(typingStep('Hi', 1)).toEqual({ next: 2, delay: 28 });
    expect(typingStep('Hi', 2)).toBeNull();
  });
});

describe('prefersReducedMotion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('follows the browser media query', () => {
    expect(prefersReducedMotion()).toBe(false);
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    );
    expect(prefersReducedMotion()).toBe(false);
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true })),
    );
    expect(prefersReducedMotion()).toBe(true);
  });
});
