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

/** Visitor-facing copy. Status details stay out of the transcript. */
export function publicChatError(status?: number): string {
  if (status === 429) {
    return 'Too many requests right now. Please wait a moment and retry.';
  }
  if (status !== undefined && status >= 500) {
    return 'Something went wrong on our side. Please retry.';
  }
  return 'An unexpected error occurred. Please retry.';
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
    throw new Error(publicChatError(response.status));
  }
  if (!response.body) {
    throw new Error(publicChatError());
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
    buffer = parts.pop() ?? '';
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
        throw new Error(publicChatError());
      }
      if (event.event === 'done') {
        finished = true;
        break;
      }
    }
  }

  if (!finished) {
    throw new Error(publicChatError());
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
    throw new Error(publicChatError(response.status));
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
