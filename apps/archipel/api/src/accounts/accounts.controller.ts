import { Hono } from 'hono';

// @FollowsBlueprint controller-dispatch
export function buildAccountsRouter() {
  return new Hono();
}
