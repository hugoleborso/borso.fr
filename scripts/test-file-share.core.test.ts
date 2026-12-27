import { describe, expect, it } from 'vitest';
import {
  describeOversizedFile,
  selectOversizedFiles,
  SHORTEST_LONG_FILE_MS,
} from './test-file-share.core';

// @FollowsBlueprint test-pure-unit
describe('selectOversizedFiles', () => {
  it.each([
    ['long, past its share', 61_000, 239_000, ['board.test.ts']],
    ['long, at its share', 60_000, 240_000, []],
    ['past its share, at the limit of a short file', SHORTEST_LONG_FILE_MS, 1000, []],
  ])('judges a file that is %s', (_what, milliseconds, others, paths) => {
    const files = [
      { path: 'board.test.ts', milliseconds },
      ...Array.from({ length: 10 }, (_, index) => ({
        path: `${index}.test.ts`,
        milliseconds: others / 10,
      })),
    ];
    expect(selectOversizedFiles(files).map(({ path }) => path)).toEqual(paths);
  });

  it('names nothing in an empty run', () => {
    expect(selectOversizedFiles([])).toEqual([]);
  });

  it('says the file, its time and its share', () => {
    const [file] = selectOversizedFiles([
      { path: 'board.test.ts', milliseconds: 60_400 },
      { path: 'rest.test.ts', milliseconds: 60_400 },
    ]);
    expect(file === undefined ? '' : describeOversizedFile(file)).toBe(
      'board.test.ts takes 60 s, 50 % of the suite, so the other workers wait for it. Find what it waits for or repeats, then split it.',
    );
  });
});
