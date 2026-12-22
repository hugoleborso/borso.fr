import { getLook, type LookId } from './looks.utils';
import { listPieceDrawings, type PieceSetId } from './piece-sets.utils';

interface Dress {
  lookId: LookId;
  pieceSet: PieceSetId;
}

function writeThemeColour(scheme: 'light' | 'dark', colour: string): void {
  document
    .querySelector(`meta[name="theme-color"][media*="${scheme}"]`)
    ?.setAttribute('content', colour);
}

function loadPicture(url: string): void {
  const picture = new Image();
  picture.src = url;
}

// @FollowsBlueprint browser-edge-module
export function dressDocument({ lookId, pieceSet }: Dress): void {
  const look = getLook(lookId);
  document.documentElement.dataset.look = look.id;
  writeThemeColour('light', look.lightThemeColour);
  writeThemeColour('dark', look.darkThemeColour);
  for (const { variable, url } of listPieceDrawings(pieceSet, lookId)) {
    document.documentElement.style.setProperty(variable, `url('${url}')`);
    loadPicture(url);
  }
}
