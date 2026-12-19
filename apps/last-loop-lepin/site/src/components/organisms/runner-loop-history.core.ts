import type { LoopPunchDto } from '../../lib/race.types';

export function countValidPunches(punches: readonly LoopPunchDto[]): number {
  return punches.filter((punch) => punch.voidedAt === null).length;
}
