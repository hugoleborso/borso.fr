import { describe, expect, it } from 'vitest';
import { createApp } from './app';

const HEALTHY_STATUS = 200;

// @FollowsBlueprint test-back-e2e
describe('createApp', () => {
  it('answers the health route, so a deploy can tell the API is up', async () => {
    const response = await createApp().request('/api/health');

    expect(response.status).toBe(HEALTHY_STATUS);
    expect(await response.json()).toEqual({ ok: true });
  });
});
