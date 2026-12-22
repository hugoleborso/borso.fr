import { listPieceDrawings, type PieceSetId } from './piece-sets.utils';

function loadPicture(url: string): void {
  const picture = new Image();
  picture.src = url;
}

// @FollowsBlueprint browser-edge-module
export function drawPieceSet(pieceSet: PieceSetId): void {
  for (const { variable, url } of listPieceDrawings(pieceSet)) {
    document.documentElement.style.setProperty(variable, `url('${url}')`);
    loadPicture(url);
  }
}
