import { openingMessageFallback, type Profile } from './profile';
import { embedOpeningMessage } from './chat-stream';
import {
  assistantTranscriptText,
  contactChips,
  profileLoadFailure,
  openingMessageFor,
  resumeChips,
  rewindForRetry,
  transcriptEdgeFades,
  withoutFailedAssistant,
  withoutTrailingUserTurn,
} from './chat-page';

const profile: Profile = {
  name: 'Benjamin Gregg',
  displayName: 'Ben',
  headline: 'Senior Software Engineer',
  location: 'Columbus, Ohio',
  summary: '',
  photoUrl: '',
  disclosure: '',
  placeholder: false,
  focusAreas: [],
  skills: [],
  starters: [],
  openingMessage: 'Hello',
  links: {
    email: 'ben@example.invalid',
    linkedin: 'https://www.linkedin.com/in/benjamin-gregg',
    github: 'https://github.com/bensbuilds',
    phone: '6148049208',
    website: 'https://whoisben.dev',
  },
};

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
      { ...opening, id: 'user', role: 'user' as const, content: 'Hi', localOnly: false },
      { ...opening, id: 'assistant', content: 'So far', localOnly: false, pending: true },
    ];
    expect(withoutFailedAssistant(turns, 'assistant')[1]).toMatchObject({
      content: 'So far',
      pending: false,
    });
  });
});

describe('transcriptEdgeFades', () => {
  it('hides both edges when the transcript fits', () => {
    expect(transcriptEdgeFades(0, 200, 200)).toEqual({ top: false, bottom: false });
  });

  it('fades the bottom while the visitor is still at the top', () => {
    expect(transcriptEdgeFades(0, 400, 200)).toEqual({ top: false, bottom: true });
  });

  it('fades the top once the visitor scrolls past the first messages', () => {
    expect(transcriptEdgeFades(40, 400, 200)).toEqual({ top: true, bottom: true });
  });

  it('hides the bottom fade at the end of the transcript', () => {
    expect(transcriptEdgeFades(200, 400, 200)).toEqual({ top: true, bottom: false });
  });
});

describe('contactChips', () => {
  it('lists phone and the portfolio site with the other contact links', () => {
    expect(contactChips(profile).map((chip) => chip.tone)).toEqual([
      'email',
      'phone',
      'website',
      'linkedin',
      'github',
    ]);
    expect(contactChips(profile).find((chip) => chip.tone === 'website')?.label).toBe(
      'whoisben.dev',
    );
  });

  it('forwards the TalkToBen experience onto the whoisben.dev link', () => {
    const website = contactChips(profile, {
      theme: 'light',
      audienceId: 'affirm-pba-growth',
      backend: 'python',
      frontend: 'angular',
    }).find((chip) => chip.tone === 'website');
    expect(website?.href).toBe(
      'https://whoisben.dev/?theme=light&for=affirm-pba-growth&backend=python&frontend=angular',
    );
  });

  it('returns nothing before the profile loads', () => {
    expect(contactChips(null)).toEqual([]);
  });

  it('uses placeholder labels when every contact link is blank', () => {
    const chips = contactChips({
      ...profile,
      links: { email: ' ', linkedin: '', github: '', phone: '', website: '' },
    });
    expect(chips.find((chip) => chip.tone === 'email')?.enabled).toBe(false);
    expect(chips.find((chip) => chip.tone === 'phone')?.label).toBe('Phone');
    expect(chips.find((chip) => chip.tone === 'website')).toMatchObject({
      label: 'whoisben.dev',
      href: '',
      enabled: false,
    });
    expect(chips.find((chip) => chip.tone === 'linkedin')?.label).toBe('LinkedIn');
    expect(chips.find((chip) => chip.tone === 'github')?.label).toBe('GitHub');
  });
});

describe('resumeChips', () => {
  it('keeps the file downloads for the résumé menu', () => {
    expect(resumeChips().map((chip) => chip.tone)).toEqual(['pdf', 'docx']);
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
    expect(
      rewindForRetry([{ ...opening, id: 'user', role: 'user', content: '  ', localOnly: false }]),
    ).toBeNull();
  });
});

describe('profileLoadFailure', () => {
  it('uses an Error message and a fallback otherwise', () => {
    expect(profileLoadFailure(new Error('down'))).toBe('down');
    expect(profileLoadFailure('down')).toBe('The profile could not be loaded.');
  });
});

describe('openingMessageFor', () => {
  it('keeps the audience opening on the embed route', () => {
    expect(
      openingMessageFor(
        {
          openingMessage: 'Hey, Affirm team.\n\nWorth asking:\n• How does this map?',
          audience: {
            id: 'affirm-pba-growth',
            label: 'Backend role',
            company: 'Affirm',
          },
        },
        true,
      ),
    ).toContain('Hey, Affirm team');
  });

  it('uses the short embed greeting when there is no audience overlay', () => {
    expect(openingMessageFor({ openingMessage: 'Hello from the page.' }, true)).toBe(
      embedOpeningMessage,
    );
  });

  it('uses the profile opening on the full page', () => {
    expect(openingMessageFor({ openingMessage: 'Hello from the page.' }, false)).toBe(
      'Hello from the page.',
    );
    expect(openingMessageFor({ openingMessage: '  ' }, false)).toBe(openingMessageFallback);
    expect(
      openingMessageFor(
        {
          openingMessage: '',
          audience: { id: 'co', label: 'Hiring', company: 'Fixture' },
        },
        true,
      ),
    ).toBe(embedOpeningMessage);
  });
});

describe('assistantTranscriptText', () => {
  it('drops Worth asking bullets before the next API request', () => {
    expect(
      assistantTranscriptText('I shipped the bank API.\n\nWorth asking:\n• What was the scale?'),
    ).toBe('I shipped the bank API.');
  });

  it('keeps a reply that has no follow-up list', () => {
    expect(assistantTranscriptText('Just the answer.')).toBe('Just the answer.');
    expect(assistantTranscriptText('Worth asking:\n• Why?')).toBe('Worth asking:\n• Why?');
  });
});

describe('withoutTrailingUserTurn', () => {
  it('drops a trailing visitor turn left after a failed reply', () => {
    const turns = [
      opening,
      { ...opening, id: 'user', role: 'user' as const, content: 'Hi', localOnly: false },
    ];
    expect(withoutTrailingUserTurn(turns).map((turn) => turn.id)).toEqual(['opening']);
  });

  it('keeps a completed exchange', () => {
    const turns = [
      opening,
      { ...opening, id: 'user', role: 'user' as const, content: 'Hi', localOnly: false },
      { ...opening, id: 'assistant', content: 'Hello', localOnly: false },
    ];
    expect(withoutTrailingUserTurn(turns).map((turn) => turn.id)).toEqual([
      'opening',
      'user',
      'assistant',
    ]);
  });
});
