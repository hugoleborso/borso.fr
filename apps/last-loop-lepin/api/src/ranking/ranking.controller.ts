import { Hono } from 'hono';
import {
  EditionNotFoundError,
  getArchivedEditionPodium,
  getLapsCsv,
  getLiveEvents,
  getSpectatorStandings,
  getStandingsCsv,
} from './ranking.service';

const LIVE_CACHE_CONTROL = 'no-store';

/**
 * @Blueprint controller-public-router
 * @BlueprintName Public Controller Router
 * @BlueprintUsage Use for a router that is deliberately left ungated, so the missing guard reads as a choice a test pins rather than as an omission.
 * @BlueprintDescription Builds the router with no authentication middleware, and names itself for the public surface it serves so the absent `requireOrganiser` is visible from the export. Its sibling test asserts the standings answer without any session, which is what keeps the choice from being reverted by accident.
 */
const rankingRouter = new Hono()
  .get('/standings/:editionSlug', async (context) => {
    try {
      const editionSlug = context.req.param('editionSlug');
      const response = await getSpectatorStandings(editionSlug, new Date());
      context.header('Cache-Control', LIVE_CACHE_CONTROL);
      return context.json(response);
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      throw error;
    }
  })
  .get('/standings/:editionSlug/podium', async (context) => {
    try {
      const podium = await getArchivedEditionPodium(context.req.param('editionSlug'), new Date());
      context.header('Cache-Control', 'max-age=60, stale-while-revalidate=600');
      return context.json(podium);
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      throw error;
    }
  })
  .get('/standings/:editionSlug/events', async (context) => {
    try {
      const events = await getLiveEvents(context.req.param('editionSlug'));
      context.header('Cache-Control', LIVE_CACHE_CONTROL);
      return context.json(events);
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      throw error;
    }
  })
  /**
   * @Blueprint controller-file-response
   * @BlueprintName Controller File Response
   * @BlueprintUsage Use for a route that answers with a downloadable file rather than json.
   * @BlueprintDescription Sets the content type and a `content-disposition` naming the file after the edition, then answers with `context.body(csv)` rather than `context.json`, so the string is sent verbatim instead of being quoted and escaped as a json document.
   */
  .get('/standings/:editionSlug/csv', async (context) => {
    const editionSlug = context.req.param('editionSlug');
    try {
      const csv = await getStandingsCsv(editionSlug, new Date());
      context.header('content-type', 'text/csv; charset=utf-8');
      context.header('content-disposition', `attachment; filename="standings-${editionSlug}.csv"`);
      return context.body(csv);
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      throw error;
    }
  })
  // @FollowsBlueprint controller-file-response
  .get('/standings/:editionSlug/laps.csv', async (context) => {
    const editionSlug = context.req.param('editionSlug');
    try {
      const csv = await getLapsCsv(editionSlug, new Date());
      context.header('content-type', 'text/csv; charset=utf-8');
      context.header('content-disposition', `attachment; filename="laps-${editionSlug}.csv"`);
      return context.body(csv);
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      throw error;
    }
  });

export { rankingRouter };
