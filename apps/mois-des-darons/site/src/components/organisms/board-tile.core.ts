import type { BoardComponent } from '@domain/board.types';

export const TILE_TONE_CLASS = {
  poster: 'bg-ink text-butter',
  paper: 'surface-cream bg-paper',
} as const;

// @FollowsBlueprint core-decision
export function selectTileTone(component: BoardComponent): 'poster' | 'paper' {
  return component.kind === 'text' && component.isPoster ? 'poster' : 'paper';
}

export function keepWordsWhole(text: string): string {
  return text.replaceAll(/ (?=[!:;?»])/gu, '\u{A0}').replaceAll(/-(?=\S)/gu, '-\u{2060}');
}

export function nameTile(component: BoardComponent, title: string, unwritten: string): string {
  if (component.kind === 'text' && component.text !== '') return component.text;
  return title === '' ? unwritten : title;
}
