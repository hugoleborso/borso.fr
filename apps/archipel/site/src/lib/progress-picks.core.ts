import type { ImprovementTrack, ProgressCardPlay } from '@domain/cities/cities.types';
import type { DicePair, DieFace } from '@domain/dice.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { DIE_FACES } from '@domain/rules/dice.core';

const DIE_INDEXES = [0, 1] as const;

type DieIndex = (typeof DIE_INDEXES)[number];

export interface DieChoice {
  readonly index: DieIndex;
  readonly value: DieFace;
  readonly isPicked: boolean;
  readonly play: ProgressCardPlay | null;
}

export interface TrackChoice {
  readonly track: ImprovementTrack;
  readonly isPicked: boolean;
  readonly play: ProgressCardPlay;
}

export interface SeatChoice {
  readonly seat: SeatIndex;
  readonly isPicked: boolean;
  readonly play: ProgressCardPlay;
}

// @FollowsBlueprint core-view-projection
export function readPickedDice(play: ProgressCardPlay): DicePair | null {
  return play.kind === 'choose-dice' ? play.dice : null;
}

export function readPickedTrack(play: ProgressCardPlay): ImprovementTrack | null {
  return play.kind === 'cheaper-improvement' ? play.track : null;
}

export function readPickedSeat(play: ProgressCardPlay): SeatIndex | null {
  switch (play.kind) {
    case 'take-from-leader':
    case 'desert-defender':
    case 'spy':
      return play.victim;
    default:
      return null;
  }
}

export function findPickedPlay(
  plays: readonly ProgressCardPlay[],
  picked: ProgressCardPlay | null,
): ProgressCardPlay | null {
  const wanted = JSON.stringify(picked);
  return plays.find((play) => JSON.stringify(play) === wanted) ?? null;
}

function findPlayWithDie(
  plays: readonly ProgressCardPlay[],
  picked: DicePair | null,
  index: DieIndex,
  value: DieFace,
): ProgressCardPlay | null {
  const otherIndex = index === 0 ? 1 : 0;
  const wantedOther = picked?.[otherIndex] ?? value;
  const withDie = plays.flatMap((play) => {
    const dice = readPickedDice(play);
    return dice?.[index] === value ? [{ play, other: dice[otherIndex] }] : [];
  });
  const kept = withDie.find(({ other }) => other === wantedOther) ?? withDie[0];
  return kept?.play ?? null;
}

export function listDieChoices(
  plays: readonly ProgressCardPlay[],
  picked: ProgressCardPlay | null,
): DieChoice[][] {
  const dice = picked === null ? null : readPickedDice(picked);
  return DIE_INDEXES.map((index) =>
    DIE_FACES.map((value) => ({
      index,
      value,
      isPicked: dice?.[index] === value,
      play: findPlayWithDie(plays, dice, index, value),
    })),
  );
}

export function listTrackChoices(
  plays: readonly ProgressCardPlay[],
  picked: ProgressCardPlay | null,
): TrackChoice[] {
  return plays.flatMap((play) => {
    const track = readPickedTrack(play);
    return track === null ? [] : [{ track, isPicked: play === picked, play }];
  });
}

export function listSeatChoices(
  plays: readonly ProgressCardPlay[],
  picked: ProgressCardPlay | null,
): SeatChoice[] {
  return plays.flatMap((play) => {
    const seat = readPickedSeat(play);
    return seat === null ? [] : [{ seat, isPicked: play === picked, play }];
  });
}
