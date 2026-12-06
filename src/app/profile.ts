/** Public career profile from GET /api/profile. */
export interface Profile {
  name: string;
  displayName: string;
  headline: string;
  location: string;
  summary: string;
  photoUrl: string;
  disclosure: string;
  placeholder: boolean;
  focusAreas: FocusArea[];
  skills: string[];
  starters: string[];
  openingMessage: string;
  links: ProfileLinks;
  projects?: ProfileProject[];
  audience?: ProfileAudience;
}

/** Present when `?for=` matched a known audience overlay. */
export interface ProfileAudience {
  id: string;
  label: string;
  company: string;
}

/** A public site the chat can show when a reply mentions its URL. */
export interface ProfileProject {
  id: string;
  name: string;
  url: string;
  summary: string;
}

/** A short area of focus shown beside the chat. */
export interface FocusArea {
  title: string;
  detail: string;
}

/** Public links. Email and phone may be empty. */
export interface ProfileLinks {
  email: string;
  linkedin: string;
  github: string;
  phone: string;
  website: string;
}

/** Shown when the API cannot be reached. Keep this aligned with the Next.js client. */
export const disclosureFallback =
  'You are talking with an AI representation of Benjamin, not with Benjamin directly.';

/** Offline starter prompts shown when the API profile is unavailable. */
export const startersFallback = [
  'Tell me about your experience.',
  "What's your tech stack?",
  "What's next for your career?",
];

/** Offline opening chat message used when the API profile is unavailable. */
export const openingMessageFallback = [
  "Hey there! You've reached Ben's digital counterpart. Same engineering background, fewer coffee breaks.",
  "I'm here to chat about his experience, technical skills, projects, and whatever else you're curious about. Pick a question above to get started, or go off-script.",
  "Prefer the original Ben? You'll find his contact info and résumé on this page.",
  'Make yourself at home!',
].join('\n\n');

/** Offline profile with no private contact details. */
export const profileFallback: Profile = {
  name: 'Benjamin',
  displayName: 'Ben',
  headline: 'Senior Software Engineer',
  location: 'Columbus, Ohio',
  summary:
    'Over 10 years of engineering experience in bank data integrations, service modernization, scalability, and cost optimization. Contributed to scaling a consumer product from thousands to millions of customers.',
  photoUrl: '/images/portraits/portrait.jpg',
  disclosure: disclosureFallback,
  placeholder: true,
  focusAreas: [],
  skills: [],
  starters: startersFallback,
  openingMessage: openingMessageFallback,
  links: {
    // Contact details come from the API at runtime — keep offline fallback free of private contact.
    email: '',
    linkedin: 'https://www.linkedin.com/in/benjamin-gregg/',
    github: 'https://github.com/bensbuilds',
    phone: '',
    website: 'https://whoisben.dev',
  },
};

/** Fallback profile whose summary carries an error message (if provided). */
export function unavailableProfile(message: string): Profile {
  return { ...profileFallback, summary: message || profileFallback.summary };
}

/** Visitor-facing profile load failure. Development keeps the API detail. */
export function profileLoadErrorMessage(detail: string, production: boolean): string {
  return production
    ? 'The profile could not be loaded right now. Please try again shortly.'
    : detail;
}

/** Lowercase audience slug, or "" when the value is not a slug. */
export function normalizeAudienceId(value: string | null | undefined): string {
  const id = (value ?? '').trim().toLowerCase();
  if (id === '' || id.length > 64 || !/^[a-z][a-z0-9-]*$/.test(id)) {
    return '';
  }
  return id;
}

/**
 * Load the public profile. Throws when the response is not a profile.
 * Pass `production: true` to sanitize visitor-facing error messages.
 */
export async function fetchProfile(
  apiBaseUrl: string,
  audienceId?: string,
  options?: { production?: boolean },
): Promise<Profile> {
  const production = options?.production === true;
  const audience = normalizeAudienceId(audienceId);
  const url =
    audience === ''
      ? `${apiBaseUrl}/api/profile`
      : `${apiBaseUrl}/api/profile?for=${encodeURIComponent(audience)}`;
  let response: Response;
  try {
    response = await fetch(url, { cache: 'no-store' });
  } catch {
    throw new Error(
      profileLoadErrorMessage(`The TalkToBen API at ${apiBaseUrl} did not respond.`, production),
    );
  }
  if (!response.ok) {
    throw new Error(
      profileLoadErrorMessage(
        `The TalkToBen API at ${apiBaseUrl} returned HTTP ${response.status}.`,
        production,
      ),
    );
  }
  const body: unknown = await response.json();
  if (isRecord(body) && body['audience'] === null) {
    delete body['audience'];
  }
  if (!isProfile(body)) {
    throw new Error('The TalkToBen API returned a profile this client does not understand.');
  }
  return body;
}

function isProfile(value: unknown): value is Profile {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value['name'] === 'string' &&
    typeof value['displayName'] === 'string' &&
    typeof value['headline'] === 'string' &&
    typeof value['location'] === 'string' &&
    typeof value['summary'] === 'string' &&
    typeof value['photoUrl'] === 'string' &&
    typeof value['disclosure'] === 'string' &&
    typeof value['placeholder'] === 'boolean' &&
    Array.isArray(value['focusAreas']) &&
    value['focusAreas'].every(isFocusArea) &&
    Array.isArray(value['skills']) &&
    value['skills'].every((skill) => typeof skill === 'string') &&
    Array.isArray(value['starters']) &&
    value['starters'].every((starter) => typeof starter === 'string' && starter.trim() !== '') &&
    typeof value['openingMessage'] === 'string' &&
    value['openingMessage'].trim() !== '' &&
    isLinks(value['links']) &&
    (value['projects'] === undefined ||
      (Array.isArray(value['projects']) && value['projects'].every(isProject))) &&
    (value['audience'] === undefined || isAudience(value['audience']))
  );
}

function isAudience(value: unknown): value is ProfileAudience {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['label'] === 'string' &&
    typeof value['company'] === 'string'
  );
}

function isProject(value: unknown): value is ProfileProject {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    value['id'].trim() !== '' &&
    typeof value['name'] === 'string' &&
    value['name'].trim() !== '' &&
    typeof value['url'] === 'string' &&
    value['url'].trim() !== '' &&
    typeof value['summary'] === 'string' &&
    value['summary'].trim() !== ''
  );
}

function isFocusArea(value: unknown): value is FocusArea {
  return (
    isRecord(value) && typeof value['title'] === 'string' && typeof value['detail'] === 'string'
  );
}

function isLinks(value: unknown): value is ProfileLinks {
  return (
    isRecord(value) &&
    typeof value['email'] === 'string' &&
    typeof value['linkedin'] === 'string' &&
    typeof value['github'] === 'string' &&
    typeof value['phone'] === 'string' &&
    typeof value['website'] === 'string'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
