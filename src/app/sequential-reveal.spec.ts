import { describe, expect, it } from 'vitest';
import {
  initialSequentialReveal,
  projectCardLabel,
  sequentialShown,
  sequentialStep,
  splitProjectCardLabel,
} from './sequential-reveal';

describe('sequentialShown', () => {
  it('shows every label at once when motion is reduced', () => {
    expect(sequentialShown(['One', 'Two'], initialSequentialReveal(), true)).toEqual({
      shown: ['One', 'Two'],
      activeTyping: false,
      settled: true,
    });
  });

  it('hides labels that have not started yet', () => {
    expect(sequentialShown(['One', 'Two'], { finished: 0, count: 2 }, false)).toEqual({
      shown: ['On', ''],
      activeTyping: true,
      settled: false,
    });
  });

  it('settles immediately when there is nothing to type', () => {
    expect(sequentialShown([], initialSequentialReveal(), false)).toEqual({
      shown: [],
      activeTyping: false,
      settled: true,
    });
  });

  it('treats a missing label as empty', () => {
    const labels = Array<string>(1);
    expect(sequentialShown(labels, { finished: 0, count: 0 }, false).shown).toEqual([undefined]);
    expect(sequentialStep(labels, { finished: 0, count: 0 })).toEqual({
      next: { finished: 1, count: 0 },
      delay: 0,
    });
  });

  it('marks settled once every label has finished', () => {
    expect(sequentialShown(['One'], { finished: 1, count: 0 }, false)).toEqual({
      shown: ['One'],
      activeTyping: false,
      settled: true,
    });
  });
});

describe('sequentialStep', () => {
  it('types the active label then advances to the next one', () => {
    const labels = ['Hi', 'Yo'];
    let state = initialSequentialReveal();

    state = sequentialStep(labels, state)!.next;
    expect(state).toEqual({ finished: 0, count: 2 });

    state = sequentialStep(labels, state)!.next;
    expect(state).toEqual({ finished: 1, count: 0 });

    state = sequentialStep(labels, state)!.next;
    expect(state).toEqual({ finished: 1, count: 2 });

    state = sequentialStep(labels, state)!.next;
    expect(state).toEqual({ finished: 2, count: 0 });
    expect(sequentialStep(labels, state)).toBeNull();
  });
});

describe('projectCardLabel', () => {
  it('joins name and summary for one typed label', () => {
    expect(projectCardLabel({ name: 'Site', summary: 'A demo.' })).toBe('Site\nA demo.');
  });

  it('splits the label back into name and summary', () => {
    expect(splitProjectCardLabel('Site\nA demo.')).toEqual({ name: 'Site', summary: 'A demo.' });
    expect(splitProjectCardLabel('Site')).toEqual({ name: 'Site', summary: '' });
  });
});
