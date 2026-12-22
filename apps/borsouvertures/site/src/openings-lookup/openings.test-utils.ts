import { Chess } from 'chess.js';
import openingsDocument from '@/openings/openings.json';
import untrainedOpenings from '@/openings/untrained-openings.json';
import { parseOpenings } from '@/openings/parseOpenings.utils';
import type { Line, NamedOpening, Opening } from '@/openings/types';

export type NamedMoves = readonly [name: string, moves: string];

export function buildLine([name, moves]: NamedMoves): Line {
  const game = new Chess();
  for (const san of moves.split(' ')) game.move(san);
  const history = game.history({ verbose: true });
  return {
    id: name,
    name,
    eco: 'A00',
    movesSan: history.map(({ san }) => san),
    movesUci: history.map(({ lan }) => lan),
  };
}

// @FollowsBlueprint test-fixtures-object-mother
export function buildOpening(name: string, namedMoves: readonly NamedMoves[]): Opening {
  return {
    id: name.toLowerCase().replaceAll(' ', '-'),
    name,
    ecoCodes: [],
    variations: [{ id: 'main-line', name: 'Main Line', lines: namedMoves.map(buildLine) }],
  };
}

export function readShippedOpenings(): Opening[] {
  return parseOpenings(openingsDocument);
}

export function readEveryNamedOpening(): NamedOpening[] {
  return [...readShippedOpenings(), ...untrainedOpenings];
}
