import { apiBackendFromSearch, apiBaseFor, resolveApiBackend } from './api-backend';

const origins = {
  go: 'https://api.talktoben.ai/',
  python: 'https://api.python.talktoben.ai/',
};

describe('apiBackendFromSearch', () => {
  it('reads backend and ignores a leftover lang parameter', () => {
    expect(apiBackendFromSearch('?backend=python&for=seesaw')).toBe('python');
    expect(apiBackendFromSearch('lang=go')).toBeNull();
    expect(apiBackendFromSearch('?lang=python')).toBeNull();
    expect(apiBackendFromSearch('?backend=go&lang=python')).toBe('go');
  });

  it('ignores a missing or unknown value', () => {
    expect(apiBackendFromSearch('')).toBeNull();
    expect(apiBackendFromSearch('?backend=rust')).toBeNull();
  });
});

describe('resolveApiBackend', () => {
  it('uses Python only when that origin is configured', () => {
    expect(resolveApiBackend('?backend=python', origins.python)).toBe('python');
    expect(resolveApiBackend('?lang=python', origins.python)).toBe('go');
    expect(resolveApiBackend('?backend=python', '')).toBe('go');
    expect(resolveApiBackend('?backend=go', origins.python)).toBe('go');
    expect(resolveApiBackend('', origins.python)).toBe('go');
  });
});

describe('apiBaseFor', () => {
  it('strips a trailing slash and picks the twin', () => {
    expect(apiBaseFor('go', origins)).toBe('https://api.talktoben.ai');
    expect(apiBaseFor('python', origins)).toBe('https://api.python.talktoben.ai');
  });
});
