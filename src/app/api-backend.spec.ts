import { apiBackendFromSearch, apiBaseFor, resolveApiBackend } from './api-backend';

const origins = {
  go: 'https://api.talktoben.ai/',
  python: 'https://api.python.talktoben.ai/',
};

describe('apiBackendFromSearch', () => {
  it('reads go and python', () => {
    expect(apiBackendFromSearch('?lang=python&for=seesaw')).toBe('python');
    expect(apiBackendFromSearch('lang=go')).toBe('go');
  });

  it('ignores a missing or unknown language', () => {
    expect(apiBackendFromSearch('')).toBeNull();
    expect(apiBackendFromSearch('?lang=rust')).toBeNull();
  });
});

describe('resolveApiBackend', () => {
  it('uses Python only when that origin is configured', () => {
    expect(resolveApiBackend('?lang=python', origins.python)).toBe('python');
    expect(resolveApiBackend('?lang=python', '')).toBe('go');
    expect(resolveApiBackend('?lang=go', origins.python)).toBe('go');
    expect(resolveApiBackend('', origins.python)).toBe('go');
  });
});

describe('apiBaseFor', () => {
  it('strips a trailing slash and picks the twin', () => {
    expect(apiBaseFor('go', origins)).toBe('https://api.talktoben.ai');
    expect(apiBaseFor('python', origins)).toBe('https://api.python.talktoben.ai');
  });
});
