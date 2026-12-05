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

/** Lowercase audience slug, or "" when the value is not a slug. */
export function normalizeAudienceId(value: string | null | undefined): string {
  const id = (value ?? '').trim().toLowerCase();
  if (id === '' || id.length > 64 || !/^[a-z][a-z0-9-]*$/.test(id)) {
    return '';
  }
  return id;
}

/** Load the public profile. Throws when the response is not a profile. */
export async function fetchProfile(apiBaseUrl: string, audienceId?: string): Promise<Profile> {
  const audience = normalizeAudienceId(audienceId);
  const url =
    audience === ''
      ? `${apiBaseUrl}/api/profile`
      : `${apiBaseUrl}/api/profile?for=${encodeURIComponent(audience)}`;
  let response: Response;
  try {
    response = await fetch(url, { cache: 'no-store' });
  } catch {
    throw new Error(`The TalkToBen API at ${apiBaseUrl} did not respond.`);
  }
  if (!response.ok) {
    throw new Error(`The TalkToBen API at ${apiBaseUrl} returned HTTP ${response.status}.`);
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
