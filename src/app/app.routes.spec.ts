import { appConfig } from './app.config';
import { routes } from './app.routes';

describe('application routes', () => {
  it('serves the full page and the embed from the same chat page', () => {
    expect(routes.map((route) => [route.path, route.data])).toEqual([
      ['', { embed: false }],
      ['embed', { embed: true }],
      ['roles', undefined],
    ]);
    expect(appConfig.providers.length).toBeGreaterThan(0);
  });
});
