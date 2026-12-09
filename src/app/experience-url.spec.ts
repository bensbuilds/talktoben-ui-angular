import { embedPath, isWhoisbenWebsite, withExperienceParams } from './experience-url';

describe('isWhoisbenWebsite', () => {
  it('accepts whoisben.dev with or without www', () => {
    expect(isWhoisbenWebsite('https://whoisben.dev')).toBe(true);
    expect(isWhoisbenWebsite('https://www.whoisben.dev/')).toBe(true);
    expect(isWhoisbenWebsite('https://whoisben.dev/resume')).toBe(true);
  });

  it('rejects other hosts and invalid URLs', () => {
    expect(isWhoisbenWebsite('https://talktoben.ai')).toBe(false);
    expect(isWhoisbenWebsite('https://whoisben.dev.evil.com')).toBe(false);
    expect(isWhoisbenWebsite('not a url')).toBe(false);
    expect(isWhoisbenWebsite('')).toBe(false);
  });
});

describe('withExperienceParams', () => {
  it('appends theme, frontend, and optional for/backend', () => {
    expect(
      withExperienceParams('https://whoisben.dev', {
        theme: 'dark',
        audienceId: 'affirm-pba-growth',
        backend: 'python',
        frontend: 'angular',
      }),
    ).toBe(
      'https://whoisben.dev/?theme=dark&for=affirm-pba-growth&backend=python&frontend=angular',
    );
  });

  it('omits Go backend and invalid audience, and keeps an existing path', () => {
    expect(
      withExperienceParams('https://www.whoisben.dev/about', {
        theme: 'light',
        audienceId: 'bad id',
        backend: 'go',
        frontend: 'next',
      }),
    ).toBe('https://www.whoisben.dev/about?theme=light&frontend=next');
  });

  it('leaves non-whoisben URLs alone', () => {
    expect(
      withExperienceParams('https://fixture.example.invalid', {
        theme: 'dark',
        frontend: 'angular',
      }),
    ).toBe('https://fixture.example.invalid');
  });

  it('returns blank or invalid base URLs unchanged', () => {
    expect(withExperienceParams('', { theme: 'dark', frontend: 'angular' })).toBe('');
    expect(withExperienceParams('  ', { theme: 'dark', frontend: 'angular' })).toBe('  ');
  });
});

describe('embedPath', () => {
  it('keeps a normalized audience, python backend, and theme', () => {
    expect(
      embedPath('?backend=python&for=Affirm-PBA-Growth&theme=light&devtools=1&frontend=angular'),
    ).toBe('/embed?for=affirm-pba-growth&backend=python&theme=light');
  });

  it('drops the default backend, invalid values, and keys the embed ignores', () => {
    expect(embedPath('?for=bad id&backend=go&theme=sepia&devtools=1')).toBe('/embed');
    expect(embedPath('')).toBe('/embed');
    expect(embedPath('for=seesaw&theme=dark')).toBe('/embed?for=seesaw&theme=dark');
  });
});
