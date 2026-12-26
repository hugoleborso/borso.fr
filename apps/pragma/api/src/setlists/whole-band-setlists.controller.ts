import { Hono } from 'hono';
import { requireMemberSession } from '../auth/member-session.middleware';
import { getAllBreaks } from './setlist-break.service';
import { getAllEntries } from './setlists.service';
import { getAllVotes } from './voting.service';

// @FollowsBlueprint controller-dispatch
export function buildWholeBandSetlistsRouter() {
  return new Hono()
    .get('/entries', requireMemberSession, async (context) => {
      const setlistEntries = await getAllEntries();
      return context.json({ entries: setlistEntries });
    })
    .get('/breaks', requireMemberSession, async (context) => {
      const breaks = await getAllBreaks();
      return context.json({ breaks });
    })
    .get('/votes', requireMemberSession, async (context) => {
      const votes = await getAllVotes();
      return context.json({ votes });
    });
}
