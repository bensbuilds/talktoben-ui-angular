/** One progress line from POST /api/role-overlays. */
export interface RoleOverlayStep {
  step: string;
  label: string;
}

/** Audience identity returned when the overlay is ready. */
export interface RoleOverlayResult {
  id: string;
  label: string;
  company: string;
}

/** A step shown on the creation page. */
export interface RoleOverlayStepView extends RoleOverlayStep {
  status: 'active' | 'done';
}

/** Failure the creation page can show. */
export class RoleOverlayError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'RoleOverlayError';
  }
}

const SAFE_ERRORS = new Set([
  'url must be an https link',
  'url host is not public',
  'the posting could not be fetched',
  'that page did not include a job posting',
  'too many requests',
  'request body must be JSON with a url',
  'request body is too large',
]);

/** Mark earlier steps done and append `step` as the active one. */
export function noteRoleOverlayProgress(
  current: RoleOverlayStepView[],
  step: RoleOverlayStep,
): RoleOverlayStepView[] {
  const done = current.map((item) => ({ ...item, status: 'done' as const }));
  return [...done, { step: step.step, label: step.label, status: 'active' }];
}

/** Mark every step done after the overlay is stored. */
export function completeRoleOverlaySteps(current: RoleOverlayStepView[]): RoleOverlayStepView[] {
  return current.map((item) => ({ ...item, status: 'done' as const }));
}

/** Path of the chat page for a stored overlay. */
export function roleOverlayPath(id: string): string {
  return `/?for=${encodeURIComponent(id)}`;
}

/** Visitor copy for a failed create. Unknown failures stay generic. */
export function roleOverlayErrorMessage(error: unknown): string {
  if (error instanceof RoleOverlayError) {
    return error.message;
  }
  return 'The overlay could not be created.';
}

/** Map an HTTP status to visitor copy. */
export function publicRoleOverlayError(status?: number): string {
  if (status === 400) {
    return 'Enter an https link to a job posting.';
  }
  if (status === 429) {
    return 'Too many overlays from this network. Wait an hour and try again.';
  }
  if (status === 413) {
    return 'That link is too long.';
  }
  return 'The overlay could not be created.';
}

/**
 * POST /api/role-overlays and return the stored audience when the stream finishes.
 */
export async function createRoleOverlay(
  apiBase: string,
  url: string,
  onProgress: (step: RoleOverlayStep) => void,
  signal?: AbortSignal,
): Promise<RoleOverlayResult> {
  const response = await fetch(`${apiBase.replace(/\/$/, '')}/api/role-overlays`, {
    method: 'POST',
    headers: {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url }),
    signal,
  });
  if (!response.ok) {
    throw new RoleOverlayError(publicRoleOverlayError(response.status), response.status);
  }
  if (!response.body) {
    throw new RoleOverlayError(publicRoleOverlayError());
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result: RoleOverlayResult | null = null;
  while (result === null) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() as string;
    for (const part of parts) {
      const event = parseSse(part);
      if (!event) {
        continue;
      }
      if (event.event === 'progress') {
        const step = readProgress(event.data);
        if (step) {
          onProgress(step);
        }
        continue;
      }
      if (event.event === 'error') {
        throw new RoleOverlayError(readSafeError(event.data));
      }
      if (event.event === 'done') {
        result = readResult(event.data);
        if (!result) {
          throw new RoleOverlayError(publicRoleOverlayError());
        }
        break;
      }
    }
  }
  if (!result) {
    throw new RoleOverlayError(publicRoleOverlayError());
  }
  return result;
}

function parseSse(block: string): { event: string; data: string } | null {
  let event = 'message';
  const dataLines: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) {
      event = line.slice('event:'.length).trim();
      continue;
    }
    if (line.startsWith('data:')) {
      dataLines.push(line.slice('data:'.length).trimStart());
    }
  }
  if (dataLines.length === 0) {
    return null;
  }
  return { event, data: dataLines.join('\n') };
}

function readProgress(data: string): RoleOverlayStep | null {
  const parsed = readRecord(data);
  if (!parsed || typeof parsed['step'] !== 'string' || typeof parsed['label'] !== 'string') {
    return null;
  }
  return { step: parsed['step'], label: parsed['label'] };
}

function readResult(data: string): RoleOverlayResult | null {
  const parsed = readRecord(data);
  if (
    !parsed ||
    typeof parsed['id'] !== 'string' ||
    typeof parsed['label'] !== 'string' ||
    typeof parsed['company'] !== 'string'
  ) {
    return null;
  }
  return { id: parsed['id'], label: parsed['label'], company: parsed['company'] };
}

function readSafeError(data: string): string {
  const parsed = readRecord(data);
  if (parsed && typeof parsed['error'] === 'string' && SAFE_ERRORS.has(parsed['error'])) {
    return parsed['error'];
  }
  return publicRoleOverlayError();
}

function readRecord(data: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(data);
    if (typeof parsed === 'object' && parsed !== null) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}
