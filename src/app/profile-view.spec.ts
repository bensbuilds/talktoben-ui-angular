import {
  formatBubbleTime,
  formatPhone,
  hostLabel,
  pathTail,
  phoneHref,
  portraitUrl,
} from './profile-view';

describe('portraitUrl', () => {
  it('keeps an absolute URL', () => {
    expect(portraitUrl('https://cdn.example.invalid/portrait.jpg')).toBe(
      'https://cdn.example.invalid/portrait.jpg',
    );
  });

  it('resolves a site path on the Next.js host', () => {
    expect(portraitUrl('/images/portraits/portrait.jpg')).toBe(
      'https://talktoben.ai/images/portraits/portrait.jpg',
    );
    expect(portraitUrl('images/portraits/portrait.jpg')).toBe(
      'https://talktoben.ai/images/portraits/portrait.jpg',
    );
    expect(portraitUrl('  ')).toBe('');
    expect(portraitUrl('http://cdn.example.invalid/portrait.jpg')).toBe(
      'http://cdn.example.invalid/portrait.jpg',
    );
  });
});

describe('pathTail', () => {
  it('uses the last path segment', () => {
    expect(pathTail('https://github.example.invalid/bensbuilds')).toBe('bensbuilds');
    expect(pathTail('https://github.example.invalid/')).toBe('github.example.invalid');
    expect(pathTail('not a url')).toBe('not a url');
  });
});

describe('hostLabel', () => {
  it('drops a leading www', () => {
    expect(hostLabel('https://www.whoisben.dev/resume')).toBe('whoisben.dev');
    expect(hostLabel('not a url')).toBe('not a url');
  });
});

describe('formatPhone', () => {
  it('formats a 10-digit US number', () => {
    expect(formatPhone('5551234567')).toBe('(555) 123-4567');
    expect(formatPhone('15551234567')).toBe('(555) 123-4567');
  });

  it('leaves a short value unchanged', () => {
    expect(formatPhone('123')).toBe('123');
  });
});

describe('phoneHref', () => {
  it('adds the US country code', () => {
    expect(phoneHref('(555) 123-4567')).toBe('tel:+15551234567');
    expect(phoneHref('1-555-123-4567')).toBe('tel:+15551234567');
    expect(phoneHref('call me')).toBe('');
  });
});

describe('formatBubbleTime', () => {
  it('formats a clock time', () => {
    expect(formatBubbleTime(new Date('2026-12-08T20:26:00'))).toMatch(/\d/);
  });
});
