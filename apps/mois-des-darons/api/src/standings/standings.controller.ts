import { Hono } from 'hono';
import { getMemberId, requireMember } from '../accounts/member-session.middleware';
import { getStandings, readRequestNow } from './standings.service';

// @FollowsBlueprint controller-guarded-router
export function buildStandingsRouter() {
  return new Hono().use('*', requireMember).get('/', async (context) => {
    const standings = await getStandings({
      viewerId: getMemberId(context),
      now: readRequestNow(context),
    });
    return context.json(standings);
  });
}
