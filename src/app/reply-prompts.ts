/** Line that marks tappable follow-up questions in an assistant reply. */
export const replyPromptHeading = 'Worth asking:';

const bulletLine = /^[•\-*]\s+(.+?)\s*$/u;

/** Options for {@link splitReplyPrompts}. */
export type SplitReplyPromptsOptions = {
  /**
   * While tokens are still arriving, drop a trailing line that is only the
   * start of "Worth asking:" so the heading does not flash in the answer.
   */
  streaming?: boolean;
};

/**
 * Split an assistant reply into prose and questions shown as buttons.
 * Questions are the bullet lines after a "Worth asking:" line. Common Markdown
 * wrappers around that heading still count. Any other message stays one block
 * with no prompts.
 */
export function splitReplyPrompts(
  message: string,
  options?: SplitReplyPromptsOptions,
): { body: string; prompts: string[] } {
  const lines = message.replace(/\r\n/g, '\n').split('\n');
  const headingIndex = lines.findIndex((line) => isReplyPromptHeading(line));
  if (headingIndex === -1) {
    return {
      body: options?.streaming ? withoutPartialHeading(lines) : message.trim(),
      prompts: [],
    };
  }

  const prompts: string[] = [];
  for (const line of lines.slice(headingIndex + 1)) {
    const match = bulletLine.exec(line);
    const question = match?.[1]?.trim();
    if (question) {
      prompts.push(unwrapInlineMarkdown(question));
    }
  }

  const rawBody = lines.slice(0, headingIndex).join('\n');
  return {
    body: options?.streaming ? rawBody.trimEnd() : rawBody.trim(),
    prompts,
  };
}

/** True when a line is the Worth asking marker, including Markdown wrappers. */
function isReplyPromptHeading(line: string): boolean {
  return normalizePromptHeading(line) === replyPromptHeading;
}

/**
 * Strip heading marks and surrounding emphasis/code so model variants still
 * match. Leaves ordinary prose alone — only whole-line wrappers are removed.
 */
function normalizePromptHeading(line: string): string {
  let text = line.trim().replace(/^#{1,6}\s+/, '');
  for (;;) {
    const next = unwrapInlineMarkdown(text);
    if (next === text) {
      return text;
    }
    text = next;
  }
}

/** Remove one layer of surrounding bold, italic, or code markers. */
function unwrapInlineMarkdown(text: string): string {
  const trimmed = text.trim();
  const wrappers = [
    /^\*\*(.+)\*\*$/u,
    /^__(.+)__$/u,
    /^\*(.+)\*$/u,
    /^_(.+)_$/u,
    /^`(.+)`$/u,
  ] as const;
  for (const pattern of wrappers) {
    const match = pattern.exec(trimmed);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return trimmed;
}

function withoutPartialHeading(lines: string[]): string {
  const last = lines[lines.length - 1]?.trim() ?? '';
  if (isPartialReplyPromptHeading(last)) {
    return lines.slice(0, -1).join('\n').trimEnd();
  }
  return lines.join('\n');
}

/**
 * Hide a trailing line that is still being typed into the Worth asking marker,
 * including incomplete Markdown wrappers such as `**Worth ask`.
 */
function isPartialReplyPromptHeading(line: string): boolean {
  if (!line || isReplyPromptHeading(line)) {
    return false;
  }
  const candidates = [
    line,
    normalizePromptHeading(line),
    line
      .replace(/^#{1,6}\s+/, '')
      .replace(/^(\*\*|__|\*|_|`)+/u, '')
      .replace(/(\*\*|__|\*|_|`)+$/u, '')
      .trim(),
  ];
  return candidates.some((candidate) => {
    const text = candidate.trim();
    return (
      text.length > 0 &&
      text.length < replyPromptHeading.length &&
      replyPromptHeading.startsWith(text)
    );
  });
}
