import type { BoardComponent } from '@domain/board.types';

// @FollowsBlueprint core-decision
export function selectTileTone(component: BoardComponent): 'poster' | 'paper' {
  return component.kind === 'text' && component.isPoster ? 'poster' : 'paper';
}

export function keepWordsWhole(text: string): string {
  return text.replaceAll(/ (?=[!:;?»])/gu, '\u{A0}').replaceAll(/-(?=\S)/gu, '-\u{2060}');
}
