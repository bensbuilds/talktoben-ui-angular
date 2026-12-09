// Build whoisben.dev links that carry theme, audience, and backend.

import { normalizeAudienceId } from './profile';
import type { ApiBackend } from './api-backend';
import type { Theme } from './theme';

/** Frontend name whoisben.dev accepts in `?frontend=`. */
export type ExperienceFrontend = 'next' | 'angular';

/** TalkToBen experience carried onto whoisben.dev. */
export type ExperienceParams = {
  theme: Theme;
  /** Audience overlay id from `?for=` (normalized). Blank or invalid is omitted. */
  audienceId?: string | null;
  /** API twin. Go is the whoisben default, so it is omitted. */
  backend?: ApiBackend;
  /** Which TalkToBen UI the visitor came from. */
  frontend: ExperienceFrontend;
};

/**
 * Parse `url` when its host is whoisben.dev (with or without www); otherwise null.
 */
export function whoisbenUrl(url: string): URL | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    return host === 'whoisben.dev' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * True when `url` is the whoisben.dev résumé site (with or without www).
 */
export function isWhoisbenWebsite(url: string): boolean {
  return whoisbenUrl(url) !== null;
}

/**
 * Append theme, audience, backend, and frontend query params to a whoisben.dev URL
 * so Ask Ben mirrors the TalkToBen experience the visitor left.
 * Non-whoisben URLs are returned unchanged. Invalid `baseUrl` values are returned as-is.
 */
export function withExperienceParams(baseUrl: string, experience: ExperienceParams): string {
  if (!baseUrl.trim()) {
    return baseUrl;
  }
  const url = whoisbenUrl(baseUrl);
  if (!url) {
    return baseUrl;
  }
  url.searchParams.set('theme', experience.theme);
  const audience = normalizeAudienceId(experience.audienceId);
  if (audience) {
    url.searchParams.set('for', audience);
  } else {
    url.searchParams.delete('for');
  }
  if (experience.backend === 'python') {
    url.searchParams.set('backend', 'python');
  } else {
    url.searchParams.delete('backend');
  }
  // whoisben defaults to Next.js; still set the name so the round trip is explicit.
  url.searchParams.set('frontend', experience.frontend);
  return url.toString();
}
