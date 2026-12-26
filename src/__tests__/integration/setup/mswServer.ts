import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { handlers } from './mswHandlers';

const blockUnhandled = http.all('*', ({ request }) => {
  const list: string[] = ((global as any).__blockedRequests ??= []);
  list.push(`${request.method} ${request.url}`);
  return HttpResponse.error();
});

export const server = setupServer(...handlers, blockUnhandled);

export function setupMSW() {
  beforeAll(() => {
    (global as any).__mswActive = true;
    server.listen({ onUnhandledFrame: 'error' });
  });

  afterEach(() => {
    server.resetHandlers();
  });

  afterAll(() => {
    server.close();
    (global as any).__mswActive = false;
  });
}
