export const LEVELS = [
  { nameKey: 'progress.level-name.pawn', startsAt: 0 },
  { nameKey: 'progress.level-name.knight', startsAt: 60 },
  { nameKey: 'progress.level-name.bishop', startsAt: 180 },
  { nameKey: 'progress.level-name.rook', startsAt: 400 },
  { nameKey: 'progress.level-name.queen', startsAt: 800 },
  { nameKey: 'progress.level-name.king', startsAt: 1500 },
  { nameKey: 'progress.level-name.castled-king', startsAt: 2600 },
  { nameKey: 'progress.level-name.candidate-master', startsAt: 4200 },
  { nameKey: 'progress.level-name.fide-master', startsAt: 6500 },
  { nameKey: 'progress.level-name.international-master', startsAt: 9500 },
  { nameKey: 'progress.level-name.grandmaster', startsAt: 13_500 },
  { nameKey: 'progress.level-name.legend', startsAt: 19_000 },
] as const;

const PERCENT = 100;

type Level = (typeof LEVELS)[number];
export type LevelNameKey = Level['nameKey'];

export interface LevelProgress {
  level: number;
  nameKey: LevelNameKey;
  pointsIntoLevel: number;
  pointsToNextLevel: number | null;
  percent: number;
}

// @FollowsBlueprint core-projection
export function projectLevel(totalPoints: number): LevelProgress {
  const current = LEVELS.reduce<Level>(
    (reached, level) => (level.startsAt <= totalPoints ? level : reached),
    LEVELS[0],
  );
  const pointsIntoLevel = totalPoints - current.startsAt;
  const next = LEVELS.find((level) => level.startsAt > totalPoints);
  const standing = {
    level: LEVELS.indexOf(current) + 1,
    nameKey: current.nameKey,
    pointsIntoLevel,
  };
  if (next === undefined) return { ...standing, pointsToNextLevel: null, percent: PERCENT };
  return {
    ...standing,
    pointsToNextLevel: next.startsAt - totalPoints,
    percent: Math.floor((PERCENT * pointsIntoLevel) / (next.startsAt - current.startsAt)),
  };
}
