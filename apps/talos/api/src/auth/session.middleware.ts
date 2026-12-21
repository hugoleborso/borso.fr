import type { MiddlewareHandler } from 'hono';
import { TalosError } from '../helpers/errors/talos-error.types';
import { isSignedIn } from './auth.service';

// @FollowsBlueprint middleware-session-gate
export const requireSession: MiddlewareHandler = async (context, next) => {
  const isOwner = await isSignedIn(context.req.raw.headers);
  if (!isOwner) throw new TalosError('session-required');
  await next();
};
