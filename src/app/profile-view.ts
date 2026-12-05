/** Extra questions in the desktop “More…” menu. Same list as the Next.js client. */
export const moreStarters = [
  "What's an engineering accomplishment you're proud of?",
  "What's your experience with APIs and integrations?",
  'How do you approach reliability and cost in production systems?',
  'How are you using AI in your work?',
  'How do you approach system design?',
  "What's the most interesting problem you've solved?",
  'How do you collaborate with other engineers?',
  "What's something your résumé doesn't tell me?",
] as const;

const portraitHost = 'https://talktoben.ai';

/** Public résumé files served by the Next.js site. */
export const resumeFiles = {
  pdf: `${portraitHost}/files/Benjamin_Gregg_Resume.pdf`,
  word: `${portraitHost}/files/Benjamin_Gregg_Resume.docx`,
} as const;

/**
 * The profile photo is a path on the Next.js site, such as `/images/portraits/portrait.jpg`.
 * Absolute URLs are left alone.
 */
export function portraitUrl(photoUrl: string): string {
  const trimmed = photoUrl.trim();
  if (trimmed === '' || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `${portraitHost}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

/** Last path segment, used as the short label on a profile link. */
export function pathTail(url: string): string {
  try {
    const parts = new URL(url).pathname.split('/').filter((part) => part !== '');
    return parts[parts.length - 1] || hostLabel(url);
  } catch {
    return url;
  }
}

/** Hostname without a leading www. */
export function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** US display form. Other numbers stay as the profile sent them. */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (local.length !== 10) {
    return phone;
  }
  return `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}`;
}

/** tel: link for a US number. */
export function phoneHref(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) {
    return '';
  }
  return digits.startsWith('1') ? `tel:+${digits}` : `tel:+1${digits}`;
}

/** Clock time shown on a chat bubble, such as 8:26 PM. */
export function formatBubbleTime(when: Date): string {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(when);
}
