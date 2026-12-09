import {
  fetchProfile,
  normalizeAudienceId,
  openingMessageFallback,
  profileFallback,
  profileLoadErrorMessage,
  startersFallback,
  unavailableProfile,
} from './profile';

const profile = {
  name: 'Benjamin',
  displayName: 'Ben',
  headline: 'Senior Software Engineer',
  location: 'Columbus, Ohio',
  summary: 'Fixture summary for the shared browser suite.',
  photoUrl: '/images/portraits/portrait.jpg',
  disclosure: 'Fixture disclosure. This is not a live conversation.',
  placeholder: false,
  focusAreas: [{ title: 'Experience', detail: 'Fixture detail.' }],
  skills: ['TypeScript'],
  starters: ['What is your experience?'],
  openingMessage: 'Fixture opening from the shared profile.',
  links: {
    email: '',
    linkedin: 'https://linkedin.example.invalid/in/fixture',
    github: 'https://github.example.invalid/fixture',
    phone: '',
    website: 'https://fixture.example.invalid',
  },
};

describe('fetchProfile', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns a profile the client can render', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(profile), { status: 200 })),
    );
    await expect(fetchProfile('http://127.0.0.1:8099')).resolves.toMatchObject({
      displayName: 'Ben',
      openingMessage: profile.openingMessage,
    });
  });

  it('requests a known audience and keeps the overlay', async () => {
    let requested = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        requested = url;
        return new Response(
          JSON.stringify({
            ...profile,
            audience: { id: 'fixture-co', label: 'Hiring', company: 'Fixture Co' },
          }),
          { status: 200 },
        );
      }),
    );
    await expect(fetchProfile('http://127.0.0.1:8099', 'Fixture-Co')).resolves.toMatchObject({
      audience: { id: 'fixture-co', label: 'Hiring', company: 'Fixture Co' },
    });
    expect(requested).toBe('http://127.0.0.1:8099/api/profile?for=fixture-co');
  });

  it('drops a null audience field', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () => new Response(JSON.stringify({ ...profile, audience: null }), { status: 200 }),
      ),
    );
    const loaded = await fetchProfile('http://127.0.0.1:8099');
    expect(loaded.audience).toBeUndefined();
  });

  it('rejects a body that is not a profile', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 200 })),
    );
    await expect(fetchProfile('http://127.0.0.1:8099')).rejects.toThrow(/does not understand/);
  });
});

describe('normalizeAudienceId', () => {
  it('keeps a lowercase slug', () => {
    expect(normalizeAudienceId(' Fixture-Co ')).toBe('fixture-co');
  });

  it('rejects anything that is not a slug', () => {
    expect(normalizeAudienceId('has space')).toBe('');
    expect(normalizeAudienceId(null)).toBe('');
  });
});

describe('static fallbacks', () => {
  it('exposes fallback copy and prompts', () => {
    expect(openingMessageFallback.length).toBeGreaterThan(0);
    expect(startersFallback.length).toBeGreaterThan(0);
  });

  it('keeps private contact details out of the offline profile', () => {
    expect(profileFallback.links.email).toBe('');
    expect(profileFallback.links.phone).toBe('');
    expect(profileFallback.placeholder).toBe(true);
  });
});

describe('unavailableProfile', () => {
  it('uses the message as the summary', () => {
    const profile = unavailableProfile('API down');
    expect(profile.summary).toBe('API down');
    expect(profile.name).toBe(profileFallback.name);
  });

  it('keeps the fallback summary for an empty message', () => {
    expect(unavailableProfile('').summary).toBe(profileFallback.summary);
  });
});

describe('profileLoadErrorMessage', () => {
  it('keeps detail in development and sanitizes in production', () => {
    expect(profileLoadErrorMessage('detail', false)).toBe('detail');
    expect(profileLoadErrorMessage('detail', true)).toMatch(/could not be loaded/);
  });
});

describe('fetchProfile errors', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects an HTTP error and a body that is not an object', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 502 })),
    );
    await expect(fetchProfile('http://127.0.0.1:8099')).rejects.toThrow(/HTTP 502/);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('null', { status: 200 })),
    );
    await expect(fetchProfile('http://127.0.0.1:8099')).rejects.toThrow(/does not understand/);
  });

  it('rejects a profile that fails a field check and keeps a valid project', async () => {
    const invalid: unknown[] = [
      { ...profile, displayName: 1 },
      { ...profile, headline: 1 },
      { ...profile, location: 1 },
      { ...profile, summary: 1 },
      { ...profile, photoUrl: 1 },
      { ...profile, disclosure: 1 },
      { ...profile, placeholder: 'no' },
      { ...profile, focusAreas: [null] },
      { ...profile, focusAreas: [{ title: 1, detail: 'x' }] },
      { ...profile, skills: 'TypeScript' },
      { ...profile, skills: [1] },
      { ...profile, starters: [''] },
      { ...profile, starters: [1] },
      { ...profile, openingMessage: ' ' },
      { ...profile, links: null },
      { ...profile, projects: 'nope' },
      { ...profile, projects: [null] },
      { ...profile, projects: [{ id: ' ', name: 'N', url: 'https://x.test', summary: 'S' }] },
      { ...profile, projects: [{ id: 'p', name: ' ', url: 'https://x.test', summary: 'S' }] },
      { ...profile, projects: [{ id: 'p', name: 'N', url: ' ', summary: 'S' }] },
      { ...profile, projects: [{ id: 'p', name: 'N', url: 'https://x.test', summary: ' ' }] },
      { ...profile, audience: { id: 'ok', label: 'L' } },
    ];
    for (const body of invalid) {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })),
      );
      await expect(fetchProfile('http://127.0.0.1:8099')).rejects.toThrow(/does not understand/);
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              ...profile,
              projects: [
                {
                  id: 'site',
                  name: 'Fixture',
                  url: 'https://fixture.example.invalid',
                  summary: 'A fixture site.',
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );
    await expect(fetchProfile('http://127.0.0.1:8099')).resolves.toMatchObject({
      projects: [{ id: 'site' }],
    });
  });

  it('sanitizes network failures in production', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    await expect(
      fetchProfile('http://127.0.0.1:8099', undefined, { production: true }),
    ).rejects.toThrow(/could not be loaded/);
  });
});
