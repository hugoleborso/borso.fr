import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { buildBearerRequirement } from './bearer-request.middleware';

class RefusalError extends Error {}

const requireBearer = buildBearerRequirement(RefusalError, 'not-a-player');

const app = new Hono()
  .onError((failure, context) =>
    context.text(failure instanceof RefusalError ? failure.message : 'another failure', 403),
  )
  .get('/', (context) => context.json(requireBearer(context)));

// @FollowsBlueprint test-middleware-integration
describe('buildBearerRequirement', () => {
  it('reads the credential off the authorization header', async () => {
    const answer = await app.request('/', { headers: { authorization: 'Bearer abc123' } });

    expect(await answer.json()).toBe('abc123');
  });

  it('refuses a request without one, with the refusal of the application', async () => {
    const refused = await app.request('/');

    expect(refused.status).toBe(403);
    expect(await refused.text()).toBe('not-a-player');
  });
});
