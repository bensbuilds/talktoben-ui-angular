import { fetchProfile, normalizeAudienceId } from './profile';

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
