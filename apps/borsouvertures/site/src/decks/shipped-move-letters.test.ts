import { Chess, type Move } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { SHIPPED_TEXTS, type ShippedText } from './shipped-texts.test-utils';

const PIECE_MOVE = /(?<![A-Za-z\d])[A-Z][a-h]?[1-8]?x?[a-h][1-8](?![a-z\d])|(?<=[a-h][18]=)[A-Z]/g;
const KING_MOVE_IN_FRENCH = /^Rx?([a-h][1-8])$/;
const FOREIGN_LETTER_BY_LANGUAGE = { en: /^[CDTF]/, fr: /^[KQBN]/ };

function listMoves(fen: string, side: string): Move[] {
  const [board, , castling] = fen.split(' ');
  return new Chess(`${board} ${side} ${castling} - 0 1`, { skipValidation: true }).moves({
    verbose: true,
  });
}

function isKingMoveOnly(square: string, fen: string): boolean {
  return ['w', 'b'].some((side) => {
    const moves = listMoves(fen, side);
    const afterCastling = moves
      .filter((move) => move.isKingsideCastle() || move.isQueensideCastle())
      .map((move) => listMoves(move.after, side));
    return [moves, ...afterCastling].some((candidates) => {
      const pieces = new Set(
        candidates.filter(({ to }) => to === square).map(({ piece }) => piece),
      );
      return pieces.has('k') && !pieces.has('r');
    });
  });
}

function isLetterOfLanguage(move: string, { language, fen }: ShippedText): boolean {
  if (FOREIGN_LETTER_BY_LANGUAGE[language].test(move)) return false;
  if (language === 'en' || !move.startsWith('R')) return true;
  const square = KING_MOVE_IN_FRENCH.exec(move)?.[1];
  return square !== undefined && fen !== null && isKingMoveOnly(square, fen);
}

function listForeignMoves(shipped: ShippedText): string[] {
  return (shipped.text.match(PIECE_MOVE) ?? [])
    .filter((move) => !isLetterOfLanguage(move, shipped))
    .map((move) => `${move} in "${shipped.text}"`);
}

// @FollowsBlueprint test-pure-unit
describe('the piece letters of the shipped texts', () => {
  it.each(SHIPPED_TEXTS)('follow the language in %s', (_source, readTexts) => {
    const texts = readTexts();
    expect(texts.filter(({ language }) => language === 'fr').length).toBeGreaterThan(0);
    expect(texts.flatMap(listForeignMoves)).toEqual([]);
  });

  it.each([
    ['fr', 'Elle sera attaquée par Nc3', 'Nc3'],
    ['fr', 'après 2...Nbd7 ou exd8=Q', 'Nbd7, Q'],
    ['fr', 'Bxf7+ et Kh1', 'Bxf7, Kh1'],
    ['fr', 'Re2 pour le roi, Rad1 et Rd4 pour la tour', 'Rad1, Rd4'],
    ['en', 'Rd4 and Cf3, then Txd8, Da5 and Fb5', 'Cf3, Txd8, Da5, Fb5'],
    ['fr', 'Cf3, Txd8, Da5, Fb5, exd8=D et le pion B', ''],
  ] as const)('reads %s "%s" and finds "%s"', (language, text, foreign) => {
    const fen = '4k3/8/8/8/8/8/8/R2RK3 w - - 0 1';
    const found = listForeignMoves({ language, text, fen }).map((line) => line.split(' in ')[0]);
    expect(found.join(', ')).toBe(foreign);
  });
});
