export type PieceSetId = 'veillee' | 'tournament' | 'classic' | 'engraved' | 'toy' | 'paper';

export interface PieceSet {
  id: PieceSetId;
  nameKey: `looks.piece-set.${PieceSetId}`;
}

const PIECE_TYPES = ['K', 'Q', 'R', 'B', 'N', 'P'].flatMap((piece) => [`w${piece}`, `b${piece}`]);

const PIECE_SET_BY_ID: Record<PieceSetId, PieceSet> = {
  veillee: { id: 'veillee', nameKey: 'looks.piece-set.veillee' },
  tournament: { id: 'tournament', nameKey: 'looks.piece-set.tournament' },
  classic: { id: 'classic', nameKey: 'looks.piece-set.classic' },
  engraved: { id: 'engraved', nameKey: 'looks.piece-set.engraved' },
  toy: { id: 'toy', nameKey: 'looks.piece-set.toy' },
  paper: { id: 'paper', nameKey: 'looks.piece-set.paper' },
};

export const PIECE_SETS: readonly PieceSet[] = Object.values(PIECE_SET_BY_ID);

export function isPieceSetId(value: unknown): value is PieceSetId {
  return typeof value === 'string' && Object.hasOwn(PIECE_SET_BY_ID, value);
}

export function namePieceVariable(pieceType: string): string {
  return `--piece-${pieceType}`;
}

// @FollowsBlueprint utils-pure-module
export function buildPieceUrl(pieceSet: PieceSetId, pieceType: string): string {
  return `/pieces/${pieceSet}/${pieceType}.svg`;
}

export function listPieceDrawings(pieceSet: PieceSetId): { variable: string; url: string }[] {
  return PIECE_TYPES.map((pieceType) => ({
    variable: namePieceVariable(pieceType),
    url: buildPieceUrl(pieceSet, pieceType),
  }));
}
