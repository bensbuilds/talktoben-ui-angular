import { rewindForRetry, withoutFailedAssistant } from './chat-page';

const opening = {
  id: 'opening',
  role: 'assistant' as const,
  content: 'Hello',
  localOnly: true,
  pending: false,
  at: new Date('2026-12-02T00:00:00Z'),
};

describe('withoutFailedAssistant', () => {
  it('removes an empty reply and keeps the visitor turn', () => {
    const turns = [
      opening,
      { ...opening, id: 'user', role: 'user' as const, content: 'Hi', localOnly: false },
      { ...opening, id: 'assistant', content: '  ', localOnly: false, pending: true },
    ];
    expect(withoutFailedAssistant(turns, 'assistant').map((turn) => turn.id)).toEqual([
      'opening',
      'user',
    ]);
  });

  it('keeps a partial reply and marks it finished', () => {
    const turns = [
      { ...opening, id: 'assistant', content: 'So far', localOnly: false, pending: true },
    ];
    expect(withoutFailedAssistant(turns, 'assistant')[0]).toMatchObject({
      content: 'So far',
      pending: false,
    });
  });
});

describe('rewindForRetry', () => {
  it('returns the latest question and the turns before it', () => {
    const turns = [
      opening,
      { ...opening, id: 'user', role: 'user' as const, content: 'Hi', localOnly: false },
    ];
    expect(rewindForRetry(turns)?.content).toBe('Hi');
    expect(rewindForRetry(turns)?.remaining.map((turn) => turn.id)).toEqual(['opening']);
  });

  it('does nothing when the visitor has not asked yet', () => {
    expect(rewindForRetry([opening])).toBeNull();
  });
});
