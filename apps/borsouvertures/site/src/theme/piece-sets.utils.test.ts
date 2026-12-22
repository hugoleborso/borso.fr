import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  buildPieceUrl,
  isPieceSetId,
  listPieceDrawings,
  namePieceVariable,
  PIECE_SETS,
} from './piece-sets.utils';

const PUBLIC_FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), '../../public');

// @FollowsBlueprint test-pure-unit
describe('the piece sets', () => {
  it('offers La Veillée first, then five sets', () => {
    expect(PIECE_SETS.map((pieceSet) => [pieceSet.id, pieceSet.nameKey])).toEqual([
      ['veillee', 'looks.piece-set.veillee'],
      ['tournament', 'looks.piece-set.tournament'],
      ['classic', 'looks.piece-set.classic'],
      ['engraved', 'looks.piece-set.engraved'],
      ['toy', 'looks.piece-set.toy'],
      ['paper', 'looks.piece-set.paper'],
    ]);
  });

  it('accepts those sets and nothing else', () => {
    expect(PIECE_SETS.every((pieceSet) => isPieceSetId(pieceSet.id))).toBe(true);
    expect([isPieceSetId('celtic'), isPieceSetId('toString'), isPieceSetId(null)]).toEqual([
      false,
      false,
      false,
    ]);
    expect(isPieceSetId(['toy'])).toBe(false);
  });

  it('names the drawing of a piece by its set', () => {
    expect(buildPieceUrl('veillee', 'wN')).toBe('/pieces/veillee/wN.svg');
    expect(buildPieceUrl('toy', 'wN')).toBe('/pieces/toy/wN.svg');
    expect(namePieceVariable('bQ')).toBe('--piece-bQ');
  });

  it('lists the twelve drawings of a set', () => {
    const drawings = listPieceDrawings('veillee');
    expect(drawings.map((drawing) => drawing.variable)).toEqual(
      ['wK', 'bK', 'wQ', 'bQ', 'wR', 'bR', 'wB', 'bB', 'wN', 'bN', 'wP', 'bP'].map(
        (pieceType) => `--piece-${pieceType}`,
      ),
    );
    expect(drawings[0]?.url).toBe('/pieces/veillee/wK.svg');
  });

  it('ships a file for each piece of each set', () => {
    const urls = PIECE_SETS.flatMap((pieceSet) =>
      listPieceDrawings(pieceSet.id).map((drawing) => drawing.url),
    );
    expect(urls.filter((url) => !existsSync(resolve(PUBLIC_FOLDER, `.${url}`)))).toEqual([]);
  });
});
