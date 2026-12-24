import { DECK_LINE_EVENT_BATCH_LIMIT, type DeckLineEvent } from '@domain/deck-line-event.core';
import {
  buildPulledPage,
  parsePullCursor,
  projectPushReceipts,
  type PulledPage,
  type PushReceipt,
  selectPullFloor,
} from '../helpers/pull-cursor/pull-cursor.core';
import { buildDeckLineEventRow, projectDeckLineEvent } from './deck-line-events.core';
import {
  insertDeckLineEventsUnlessStored,
  listDeckLineEventsAfter,
  listDeckLineReceivedAtByIds,
} from './deck-line-events.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const ONE_ROW_BEYOND_THE_PAGE = 1;

export interface StoreDeckLineEventsParams {
  readonly events: readonly DeckLineEvent[];
  readonly now: Date;
}

// @FollowsBlueprint service-clock-injected
export async function storeDeckLineEvents(
  params: StoreDeckLineEventsParams,
): Promise<PushReceipt[]> {
  addWideEventFields({ 'deck_line_events.pushed': params.events.length });
  if (params.events.length === 0) return [];
  await insertDeckLineEventsUnlessStored(
    params.events.map((event) => buildDeckLineEventRow(event, params.now)),
  );
  const receipts = projectPushReceipts(
    await listDeckLineReceivedAtByIds(params.events.map((event) => event.id)),
  );
  addWideEventFields({ 'deck_line_events.acknowledged': receipts.length });
  return receipts;
}

// @FollowsBlueprint service-orchestration
export async function readDeckLineEventsPage(
  after: string | undefined,
): Promise<PulledPage<DeckLineEvent>> {
  const cursor = parsePullCursor(after);
  const rows = await listDeckLineEventsAfter(
    selectPullFloor(cursor),
    DECK_LINE_EVENT_BATCH_LIMIT + ONE_ROW_BEYOND_THE_PAGE,
  );
  addWideEventFields({
    'deck_line_events.has_cursor': after !== undefined,
    'deck_line_events.read': rows.length,
  });
  return buildPulledPage(rows, DECK_LINE_EVENT_BATCH_LIMIT, cursor, projectDeckLineEvent);
}
