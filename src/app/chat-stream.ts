/** One turn sent to POST /api/chat. The opening greeting is not included. */
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Greeting for `/embed`. The full page uses the profile opening message instead.
 * Kept aligned with the Next.js client so both frontends answer the same suite.
 */
export const embedOpeningMessage = [
  "Hey there! You've reached Ben's digital counterpart. Same engineering background, fewer coffee breaks.",
  "I'm here to chat about his experience, technical skills, projects, and whatever else you're curious about.",
  'Make yourself at home!',
].join('\n\n');

/** Error with visitor-safe message; `status` is the HTTP status when known. */
export class ChatRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ChatRequestError';
  }
}

/**
 * Visitor-facing copy for a failed chat turn. Never includes raw API text.
 *
 * `failures` counts consecutive failures of the same question, including this
 * one. The first failure asks for a retry. Later failures say it is still
 * failing. A rate limit keeps asking the visitor to wait.
 */
export function publicChatError(status?: number, failures = 1): string {
  const repeated = failures >= 2;
  if (status === 429) {
    return repeated
      ? 'Still too many requests. Wait a minute, then retry.'
      : 'Too many requests right now. Please wait a moment and retry.';
  }
  if (status !== undefined && status >= 500) {
    return repeated
      ? "We're still having trouble on our side. Retry in a minute, or ask something else."
      : 'Something went wrong on our side. Please retry.';
  }
  return repeated
    ? "This question still isn't going through. Retry, ask something else, or refresh the page."
    : 'An unexpected error occurred. Please retry.';
}

/** Parse one SSE block. A block without a data line is ignored. */
export function parseSseBlock(block: string): { event: string; data: string } | null {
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

/** Read `{ "text": "..." }` from a token event. Anything else is an empty token. */
export function readTokenText(data: string): string {
  try {
    const parsed: unknown = JSON.parse(data);
    if (isRecord(parsed) && typeof parsed['text'] === 'string') {
      return parsed['text'];
    }
  } catch {
    return '';
  }
  return '';
}

/**
 * Consume a POST /api/chat response. Calls `onToken` for each text chunk and
 * resolves when the `done` event arrives.
 */
export async function readChatStream(
  response: Response,
  onToken: (text: string) => void,
): Promise<void> {
  if (!response.ok) {
    throw new ChatRequestError(publicChatError(response.status), response.status);
  }
  if (!response.body) {
    throw new ChatRequestError(publicChatError(), response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;

  while (!finished) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    // split always yields at least the unfinished tail.
    buffer = parts.pop() as string;
    for (const part of parts) {
      const event = parseSseBlock(part);
      if (!event) {
        continue;
      }
      if (event.event === 'token') {
        const text = readTokenText(event.data);
        if (text) {
          onToken(text);
        }
        continue;
      }
      if (event.event === 'error') {
        throw new ChatRequestError(publicChatError());
      }
      if (event.event === 'done') {
        finished = true;
        break;
      }
    }
  }

  if (!finished) {
    throw new ChatRequestError(publicChatError());
  }
}

/** POST /api/chat and stream the reply into `onToken`. */
export async function streamChat(
  apiBaseUrl: string,
  messages: ChatMessage[],
  onToken: (text: string) => void,
  options?: { signal?: AbortSignal; audienceId?: string },
): Promise<void> {
  const audience = options?.audienceId?.trim() ?? '';
  const body: { messages: ChatMessage[]; audience?: string } = { messages };
  if (audience !== '') {
    body.audience = audience;
  }
  const response = await fetch(`${apiBaseUrl}/api/chat`, {
    method: 'POST',
    headers: {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: options?.signal,
  });
  await readChatStream(response, onToken);
}

/** POST /api/ask-ben so an unanswered question can reach Ben. */
export async function submitAskBen(
  apiBaseUrl: string,
  input: { question: string; reply: string },
): Promise<{ id: string; message: string }> {
  const response = await fetch(`${apiBaseUrl}/api/ask-ben`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      question: input.question,
      reply: input.reply,
    }),
  });
  if (!response.ok) {
    throw new ChatRequestError(publicChatError(response.status), response.status);
  }
  const body: unknown = await response.json();
  if (isRecord(body) && typeof body['id'] === 'string' && typeof body['message'] === 'string') {
    return { id: body['id'], message: body['message'] };
  }
  return { id: '', message: 'Thanks — this was sent to Ben to review.' };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
