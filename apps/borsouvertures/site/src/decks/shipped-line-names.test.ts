import { expect, it } from 'vitest';
import openingsJson from '@/openings/openings.json';
import { parseOpenings } from '@/openings/parseOpenings.utils';
import { buildDecksDocument } from '../../../scripts/decks/deck-build.core';
import {
  DECK_CONTENT_ROOTS,
  readDeckBuildInput,
} from '../../../scripts/decks/deck-folders.adapter';
import { formatLineName } from './move-notation.utils';

const SQUARE = /[a-h][1-8]/;
const PIECE_LETTER_BEFORE_A_SQUARE = /[A-Z](?=[a-hx1-8]*[a-h][1-8])/g;
const FRENCH_LETTER_BY_ENGLISH_LETTER: Readonly<Record<string, string>> = {
  K: 'R',
  Q: 'D',
  R: 'T',
  B: 'F',
  N: 'C',
};

function listShippedNames(): string[] {
  const build = buildDecksDocument(readDeckBuildInput(DECK_CONTENT_ROOTS));
  if (!build.ok) throw new Error(build.problems.join('\n'));
  const deckNames = build.document.decks.flatMap((deck) => deck.lines.map((line) => line.name));
  const bookNames = parseOpenings(openingsJson).flatMap((opening) =>
    opening.variations.flatMap((variation) => variation.lines.map((line) => line.name)),
  );
  return [...deckNames, ...bookNames];
}

function translateWordByWord(name: string): string {
  return name
    .split(' ')
    .map((word) =>
      SQUARE.test(word)
        ? word.replace(
            PIECE_LETTER_BEFORE_A_SQUARE,
            (letter) => FRENCH_LETTER_BY_ENGLISH_LETTER[letter] ?? letter,
          )
        : word,
    )
    .join(' ');
}

// @FollowsBlueprint test-pure-unit
it('writes the moves of every shipped line name in French, and changes no word', () => {
  const names = listShippedNames();
  const changed = names.filter((name) => formatLineName(name, 'fr') !== name);
  expect(changed).toContain('Main Line: 8. Nd5');
  expect(changed.filter((name) => !SQUARE.test(name))).toEqual([]);
  expect(names.map((name) => formatLineName(name, 'fr'))).toEqual(names.map(translateWordByWord));
  expect(names.map((name) => formatLineName(name, 'en'))).toEqual(names);
});
