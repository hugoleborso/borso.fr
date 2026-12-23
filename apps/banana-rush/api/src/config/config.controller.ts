import { Hono } from 'hono';
import { readPublicConfig } from './config.environment';

// @FollowsBlueprint controller-public-router
// eslint-disable-next-line borso/api-slice-adds-wide-event-fields -- the route returns readPublicConfig(), the same values on every request
export function buildConfigRouter() {
  return new Hono().get('/', (context) => context.json(readPublicConfig()));
}
