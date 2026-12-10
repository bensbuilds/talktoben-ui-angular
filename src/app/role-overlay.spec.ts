import {
  RoleOverlayError,
  completeRoleOverlaySteps,
  createRoleOverlay,
  noteRoleOverlayProgress,
  publicRoleOverlayError,
  roleOverlayErrorMessage,
  roleOverlayPath,
} from './role-overlay';

const BASE = 'https://api.example.test';

function sseResponse(chunks: string[], init?: ResponseInit): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
    ...init,
  });
}

function progress(step: string, label: string): string {
  return `event: progress\ndata: ${JSON.stringify({ step, label })}\n\n`;
}

describe('role overlay helpers', () => {
  it('builds the chat path and step list', () => {
    expect(roleOverlayPath('role-abc')).toBe('/?for=role-abc');
    expect(roleOverlayPath('role a')).toBe('/?for=role%20a');
    const active = noteRoleOverlayProgress([], { step: 'check', label: 'Checking the link' });
    const next = noteRoleOverlayProgress(active, { step: 'fetch', label: 'Fetching the posting' });
    expect(next.map((step) => step.status)).toEqual(['done', 'active']);
    expect(completeRoleOverlaySteps(next).every((step) => step.status === 'done')).toBe(true);
  });

  it('maps failures the page can show', () => {
    expect(publicRoleOverlayError(400)).toContain('https link');
    expect(publicRoleOverlayError(429)).toContain('Wait an hour');
    expect(publicRoleOverlayError(413)).toContain('too long');
    expect(publicRoleOverlayError(500)).toContain('could not be created');
    expect(publicRoleOverlayError()).toContain('could not be created');
    expect(roleOverlayErrorMessage(new RoleOverlayError('url must be an https link'))).toContain(
      'https link',
    );
    expect(roleOverlayErrorMessage('nope')).toContain('could not be created');
  });
});

describe('createRoleOverlay', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('reports progress and returns the overlay', async () => {
    fetchMock.mockResolvedValue(
      sseResponse([
        progress('check', 'Checking the link'),
        ': keep-alive\n\n',
        `event: progress\ndata: ${JSON.stringify({ step: 1 })}\n\n`,
        progress('write', 'Writing the overlay'),
        `event: done\ndata: ${JSON.stringify({
          id: 'role-1',
          label: 'Example — Role',
          company: 'Example',
        })}\n\n`,
      ]),
    );
    const seen: string[] = [];
    const result = await createRoleOverlay(`${BASE}/`, 'https://example.com/jobs/1', (step) =>
      seen.push(step.step),
    );
    expect(seen).toEqual(['check', 'write']);
    expect(result).toEqual({ id: 'role-1', label: 'Example — Role', company: 'Example' });
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/api/role-overlays`);
  });

  it('uses a safe error from the stream and hides anything else', async () => {
    fetchMock.mockResolvedValueOnce(
      sseResponse([
        `event: error\ndata: ${JSON.stringify({ error: 'url host is not public' })}\n\n`,
      ]),
    );
    await expect(
      createRoleOverlay(BASE, 'https://example.com/jobs/1', () => undefined),
    ).rejects.toThrow(/not public/);
    fetchMock.mockResolvedValueOnce(
      sseResponse([`event: error\ndata: ${JSON.stringify({ error: 'secret stack' })}\n\n`]),
    );
    await expect(
      createRoleOverlay(BASE, 'https://example.com/jobs/1', () => undefined),
    ).rejects.toThrow(/could not be created/);
    fetchMock.mockResolvedValueOnce(sseResponse(['event: error\ndata: not-json\n\n']));
    await expect(
      createRoleOverlay(BASE, 'https://example.com/jobs/1', () => undefined),
    ).rejects.toThrow(/could not be created/);
    fetchMock.mockResolvedValueOnce(sseResponse(['event: error\ndata: null\n\n']));
    await expect(
      createRoleOverlay(BASE, 'https://example.com/jobs/1', () => undefined),
    ).rejects.toThrow(/could not be created/);
    fetchMock.mockResolvedValueOnce(sseResponse(['event: error\ndata: []\n\n']));
    await expect(
      createRoleOverlay(BASE, 'https://example.com/jobs/1', () => undefined),
    ).rejects.toThrow(/could not be created/);
  });

  it('fails when the stream ends without a usable overlay', async () => {
    fetchMock.mockResolvedValueOnce(sseResponse(['event: ping\ndata: {}\n\n']));
    await expect(
      createRoleOverlay(BASE, 'https://example.com/jobs/1', () => undefined),
    ).rejects.toThrow(/could not be created/);
    fetchMock.mockResolvedValueOnce(
      sseResponse([`event: done\ndata: ${JSON.stringify({ id: 1 })}\n\n`]),
    );
    await expect(
      createRoleOverlay(BASE, 'https://example.com/jobs/1', () => undefined),
    ).rejects.toThrow(/could not be created/);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
    await expect(
      createRoleOverlay(BASE, 'https://example.com/jobs/1', () => undefined),
    ).rejects.toThrow(/could not be created/);
  });

  it('maps HTTP statuses', async () => {
    for (const status of [400, 413, 429, 500]) {
      fetchMock.mockResolvedValueOnce(new Response('no', { status }));
      await expect(
        createRoleOverlay(BASE, 'https://example.com/jobs/1', () => undefined),
      ).rejects.toBeInstanceOf(RoleOverlayError);
    }
  });
});
