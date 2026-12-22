export type MissionTone = 'first' | 'second' | 'third' | 'done';

const TONE_COUNT = 3;

// @FollowsBlueprint core-appearance
export function selectMissionTone(order: number, isDone: boolean): MissionTone {
  if (isDone) return 'done';
  const place = order % TONE_COUNT;
  if (place === 0) return 'first';
  return place === 1 ? 'second' : 'third';
}
