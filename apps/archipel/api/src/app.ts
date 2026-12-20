import { Hono } from 'hono';

// @FollowsBlueprint api-composition-root
export function createApp(): Hono {
  return new Hono().get('/api/health', (context) => context.json({ ok: true }));
}
