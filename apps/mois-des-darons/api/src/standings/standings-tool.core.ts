import type { Standings } from './standings.service';

// @FollowsBlueprint core-projection
export function projectStandingsForTool(standings: Standings, isRaceAsked: boolean) {
  const { days, lines } = standings.race;
  return {
    ranking: standings.ranking.map(({ rank, pseudo, points, goalPoints }) => ({
      rank,
      pseudo,
      points,
      goalPoints,
    })),
    waiting: standings.waiting.map(({ pseudo, goalPoints }) => ({ pseudo, goalPoints })),
    records: standings.records.map(({ holder, ...record }) => ({
      ...record,
      holder: holder.name,
    })),
    race: isRaceAsked
      ? { days, lines: lines.map(({ pseudo, cumulativePoints }) => ({ pseudo, cumulativePoints })) }
      : null,
  };
}
