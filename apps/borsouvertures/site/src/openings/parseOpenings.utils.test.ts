import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Chess, type Move } from 'chess.js';
import { describe, expect, it } from 'vitest';
import bundledOpeningsJson from './openings.json';
import { parseOpenings } from './parseOpenings.utils';

const validOpening = {
  id: 'italian',
  name: 'Italian Game',
  ecoCodes: ['C50'],
  variations: [
    {
      id: 'main',
      name: 'Main',
      lines: [
        {
          id: 'classical',
          name: 'Classical',
          eco: 'C50',
          movesSan: ['e4'],
          movesUci: ['e2e4'],
        },
      ],
    },
  ],
};

function openingWithLineOverrides(overrides: Record<string, unknown>) {
  return {
    ...validOpening,
    variations: [
      {
        id: 'main',
        name: 'Main',
        lines: [
          { id: 'a', name: 'A', eco: 'C50', movesSan: ['e4'], movesUci: ['e2e4'], ...overrides },
        ],
      },
    ],
  };
}

// @FollowsBlueprint test-pure-unit
describe('parseOpenings', () => {
  it('parses a well-formed payload', () => {
    const openings = parseOpenings([validOpening]);
    expect(openings).toHaveLength(1);
    expect(openings[0]?.variations[0]?.lines[0]?.movesUci).toEqual(['e2e4']);
  });

  it('rejects a non-array root', () => {
    expect(() => parseOpenings({})).toThrow(/root is not an array/);
  });

  it('rejects a non-object opening', () => {
    expect(() => parseOpenings(['nope'])).toThrow(/opening entry is not an object/);
  });

  it('rejects an opening missing id', () => {
    const broken = { ...validOpening, id: 42 };
    expect(() => parseOpenings([broken])).toThrow(/opening\.id is not a string/);
  });

  it('rejects a non-array ecoCodes', () => {
    const broken = { ...validOpening, ecoCodes: 'C50' };
    expect(() => parseOpenings([broken])).toThrow(/opening\.ecoCodes is not an array/);
  });

  it('rejects a non-string ecoCodes entry', () => {
    const broken = { ...validOpening, ecoCodes: [42] };
    expect(() => parseOpenings([broken])).toThrow(/opening\.ecoCodes\[0\] is not a string/);
  });

  it('rejects a non-array variations', () => {
    const broken = { ...validOpening, variations: 'main' };
    expect(() => parseOpenings([broken])).toThrow(/opening\.variations is not an array/);
  });

  it('rejects a non-object variation', () => {
    const broken = { ...validOpening, variations: ['oops'] };
    expect(() => parseOpenings([broken])).toThrow(/variation entry is not an object/);
  });

  it('rejects a malformed variation field', () => {
    const broken = {
      ...validOpening,
      variations: [{ id: 1, name: 'Main', lines: [] }],
    };
    expect(() => parseOpenings([broken])).toThrow(/variation\.id is not a string/);
  });

  it('rejects a non-array lines field', () => {
    const broken = {
      ...validOpening,
      variations: [{ id: 'main', name: 'Main', lines: 'oops' }],
    };
    expect(() => parseOpenings([broken])).toThrow(/variation\.lines is not an array/);
  });

  it('rejects a non-object line', () => {
    const broken = {
      ...validOpening,
      variations: [{ id: 'main', name: 'Main', lines: ['oops'] }],
    };
    expect(() => parseOpenings([broken])).toThrow(/line entry is not an object/);
  });

  it('rejects a malformed line.movesSan', () => {
    const broken = {
      ...validOpening,
      variations: [
        {
          id: 'main',
          name: 'Main',
          lines: [{ id: 'a', name: 'A', eco: 'C50', movesSan: [42], movesUci: ['e2e4'] }],
        },
      ],
    };
    expect(() => parseOpenings([broken])).toThrow(/line\.movesSan\[0\] is not a string/);
  });

  it('rejects an array given to expectStringArray', () => {
    const broken = {
      ...validOpening,
      variations: [
        {
          id: 'main',
          name: 'Main',
          lines: [{ id: 'a', name: 'A', eco: 'C50', movesSan: 'nope', movesUci: ['e2e4'] }],
        },
      ],
    };
    expect(() => parseOpenings([broken])).toThrow(/line\.movesSan is not an array/);
  });

  it('rejects null entries (non-object record)', () => {
    expect(() => parseOpenings([null])).toThrow(/opening entry is not an object/);
  });

  it('names the opening field it rejected', () => {
    const broken = { ...validOpening, name: 42 };
    expect(() => parseOpenings([broken])).toThrow(/opening\.name is not a string/);
  });

  it('names the variation field it rejected', () => {
    const broken = { ...validOpening, variations: [{ id: 'main', name: 42, lines: [] }] };
    expect(() => parseOpenings([broken])).toThrow(/variation\.name is not a string/);
  });

  it('names each line field it rejected', () => {
    expect(() => parseOpenings([openingWithLineOverrides({ id: 42 })])).toThrow(
      /line\.id is not a string/,
    );
    expect(() => parseOpenings([openingWithLineOverrides({ name: 42 })])).toThrow(
      /line\.name is not a string/,
    );
    expect(() => parseOpenings([openingWithLineOverrides({ eco: 42 })])).toThrow(
      /line\.eco is not a string/,
    );
    expect(() => parseOpenings([openingWithLineOverrides({ movesUci: 'e2e4' })])).toThrow(
      /line\.movesUci is not an array/,
    );
  });
});

const MAIN_LINE_VARIATION_NAME = 'Main Line';
const committedOpenings = parseOpenings(bundledOpeningsJson);
const committedLines = committedOpenings.flatMap((opening) =>
  opening.variations.flatMap((variation) =>
    variation.lines.map((line) => ({ opening, variation, line })),
  ),
);

const playedMoveByLineStart = new Map<string, Move>();

function playOnceAfter(previous: Move | null, lineStart: string, san: string): Move {
  const alreadyPlayed = playedMoveByLineStart.get(lineStart);
  if (alreadyPlayed !== undefined) return alreadyPlayed;
  const move = new Chess(previous?.after).move(san);
  playedMoveByLineStart.set(lineStart, move);
  return move;
}

function replaySanAsUci(movesSan: readonly string[]): string[] {
  let previous: Move | null = null;
  return movesSan.map((san, index) => {
    previous = playOnceAfter(previous, movesSan.slice(0, index + 1).join(' '), san);
    return previous.lan;
  });
}

function readVariationName(lineName: string): string {
  const [, afterColon] = lineName.split(': ');
  if (afterColon === undefined) return MAIN_LINE_VARIATION_NAME;
  return afterColon.split(',')[0] ?? afterColon;
}

function findMostSpecificOpeningName(lineName: string): string | undefined {
  return committedOpenings
    .map((opening) => opening.name)
    .filter((name) => lineName.startsWith(name))
    .toSorted((left, right) => right.length - left.length)[0];
}

function fromHere(relativePath: string): string {
  return fileURLToPath(new URL(relativePath, import.meta.url));
}

describe('the committed openings dataset', () => {
  it('gives every line an id no sibling line shares', () => {
    const collisions = parseOpenings(bundledOpeningsJson).flatMap((opening) =>
      opening.variations.flatMap((variation) => {
        const counts = new Map<string, number>();
        for (const line of variation.lines) {
          counts.set(line.id, (counts.get(line.id) ?? 0) + 1);
        }
        return Array.from(counts)
          .filter(([, count]) => count > 1)
          .map(([lineId]) => `${opening.id}/${variation.id}/${lineId}`);
      }),
    );

    expect(collisions).toEqual([]);
  });

  it('writes every line in SAN and in UCI as the same moves', () => {
    const mismatches = committedLines
      .filter(({ line }) => replaySanAsUci(line.movesSan).join(' ') !== line.movesUci.join(' '))
      .map(({ line }) => line.id);
    expect(mismatches).toEqual([]);
  });

  it('sorts the lines of every variation by name', () => {
    const unsorted = committedOpenings.flatMap((opening) =>
      opening.variations
        .filter((variation) => {
          const names = variation.lines.map((line) => line.name);
          const sorted = names.toSorted((left, right) => left.localeCompare(right));
          return names.join('|') !== sorted.join('|');
        })
        .map((variation) => `${opening.id}/${variation.id}`),
    );
    expect(unsorted).toEqual([]);
  });

  it('names each variation from the line titles, between the colon and the first comma, or Main Line', () => {
    const misnamed = committedLines
      .filter(({ variation, line }) => readVariationName(line.name) !== variation.name)
      .map(({ line }) => line.name);
    expect(misnamed).toEqual([]);
  });

  it('lists each ECO code of an opening once, and every code of its lines', () => {
    const repeated = committedOpenings.filter(
      (opening) => new Set(opening.ecoCodes).size !== opening.ecoCodes.length,
    );
    const unlisted = committedLines.filter(
      ({ opening, line }) => !opening.ecoCodes.includes(line.eco),
    );
    expect(repeated.map((opening) => opening.id)).toEqual([]);
    expect(unlisted.map(({ line }) => line.id)).toEqual([]);
  });

  it('files each line under the most specific opening its title starts with', () => {
    const misfiled = committedLines
      .filter(({ opening, line }) => findMostSpecificOpeningName(line.name) !== opening.name)
      .map(({ line }) => line.name);
    expect(misfiled).toEqual([]);
  });

  it('serves the same bytes it bundles', () => {
    expect(readFileSync(fromHere('../../public/openings.json'), 'utf-8')).toBe(
      readFileSync(fromHere('./openings.json'), 'utf-8'),
    );
  });
});
