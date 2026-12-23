import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';

const HEALTHY_STATUS = 200;
const SITE_ORIGIN = 'http://localhost:5182';

// @FollowsBlueprint test-back-e2e
describe('createApp', () => {
  it('answers the health route, so a deploy can tell the API is up', async () => {
    const response = await createApp().request('/api/health');

    expect(response.status).toBe(HEALTHY_STATUS);
    expect(await response.json()).toEqual({ ok: true });
  });
});

describe('createApp, sent a body that is not JSON', () => {
  it('refuses it as a bad request instead of failing', async () => {
    const response = await createApp().request('/api/accounts/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"pseudo":',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'value-out-of-range' });
  });
});

describe('createApp, asked from a browser page', () => {
  it('lets the site of its stage read an answer with the session cookie', async () => {
    const response = await createApp().request('/api/health', { headers: { origin: SITE_ORIGIN } });

    expect(response.headers.get('access-control-allow-origin')).toBe(SITE_ORIGIN);
    expect(response.headers.get('access-control-allow-credentials')).toBe('true');
  });

  it('names no allowed origin to another page', async () => {
    const response = await createApp().request('/api/health', {
      headers: { origin: 'https://attacker.example' },
    });

    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('createApp, writing its wide event', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes one wide event for a request through the composition root', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await createApp().request('/api/health');

    const writtenEvents = write.mock.calls.map(([line]) => {
      const writtenEvent: unknown = JSON.parse(String(line));
      return writtenEvent;
    });
    expect(writtenEvents).toEqual([
      expect.objectContaining({
        'service.name': 'mois-des-darons-api',
        'event.kind': 'http',
        'http.route': '/api/health',
        'http.response.status_code': 200,
        outcome: 'success',
      }),
    ]);
  });
});
