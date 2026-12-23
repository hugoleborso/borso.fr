import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import type { TaskReading } from '../tasks/task-view.core';
import { listTasks } from '../tasks/tasks.service';
import { buildCalendar, type ScoredDay } from './calendar.core';
import { type Race, traceRace } from './race.core';
import {
  listWaitingMembers,
  type RankedMember,
  rankMembers,
  type WaitingMember,
} from './ranking.core';
import { selectRecords, type StandingsRecord } from './records.core';
import { scoreSuccesses } from './scored-success.core';
import { projectStandingsForTool } from './standings-tool.core';
import { listEntrantRows, listValidSuccessRows } from './standings.repository';

export { defineTool } from '../mcp/mcp.service';
export { readRequestNow } from '../helpers/clock/request-clock.environment';

export interface Standings {
  readonly ranking: readonly RankedMember[];
  readonly waiting: readonly WaitingMember[];
  readonly race: Race;
  readonly days: readonly ScoredDay[];
  readonly records: readonly StandingsRecord[];
}

// @FollowsBlueprint service-read-model
export async function getStandings(reading: TaskReading): Promise<Standings> {
  const [rows, tasks, entrants] = await Promise.all([
    listValidSuccessRows(reading.now),
    listTasks(reading),
    listEntrantRows(),
  ]);
  const successes = scoreSuccesses(rows, tasks);
  const ranking = rankMembers(successes);
  addWideEventFields({
    'standings.success_count': successes.length,
    'standings.ranked_count': ranking.length,
  });
  return {
    ranking,
    waiting: listWaitingMembers(entrants, ranking),
    race: traceRace(successes, ranking, reading.now),
    days: buildCalendar(successes, reading.now),
    records: selectRecords(successes),
  };
}

export async function getStandingsForTool(isRaceAsked: boolean, reading: TaskReading) {
  return projectStandingsForTool(await getStandings(reading), isRaceAsked);
}
