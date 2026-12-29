import { describe, expect, it } from 'vitest';
import { checkCoveringTests, countBehaviours } from './covering-tests.core.ts';

const SPEC = 'docs/features/pragma/sign-up/spec/spec.md';
const TABLE = 'docs/features/pragma/sign-up/validation/covering-tests.md';
const TEST = 'apps/pragma/site/src/Page.test.tsx';
const TWO_BEHAVIOURS =
  '# Sign up\n\n## Behaviours\n\n1. A code opens.\n2. A bad code is refused.\n';
const HEADER = '# Covering tests\n\n| Behaviour | Test file | Test title |\n| --- | --- | --- |\n';

function check(files: Readonly<Record<string, string>>): readonly string[] {
  return checkCoveringTests(SPEC, (path) => files[path] ?? null);
}

function checkRows(...rows: string[]): readonly string[] {
  return check({
    [SPEC]: TWO_BEHAVIOURS,
    [TABLE]: `${HEADER}${rows.join('\n')}\n`,
    [TEST]: "it('opens with a code', …)\nit('says a | b', …)\n",
  });
}

const HELD = `| 1 | \`${TEST}\` | opens with a code |`;

// @FollowsBlueprint test-pure-unit
describe('countBehaviours', () => {
  it.each([
    ['## Behaviours\n\n1. a\n2. b\n   - detail\n10. c\n\n## Success\n\n1. d\n', 3],
    ['- before\n\n## Use cases / edge cases\n\n### Happy path\n\n1. a\n\n### Edge\n\n- b\n', 2],
    ['### Behaviours, each with its evidence\n\n- a\ntext - b\n', 1],
    ['## Behaviours\n\n1. a\n2. b', 2],
    ['## Behaviour\n\n1. a\n2. b\n', 2],
    ['## Behavioursome\n\n- a\n', 0],
    ['See ## Behaviours\n\n- a\n', 0],
    ['# Behaviours\n\n- a\n', 0],
    ['## Behaviours\n\n-a\n1.b\n', 0],
  ])('reads the first-level items of the section: %j', (spec, count) => {
    expect(countBehaviours(spec)).toBe(count);
  });
});

describe('checkCoveringTests', () => {
  it('asks nothing of a spec that lists no behaviour', () => {
    expect(check({ [SPEC]: '# Sign up\n\n## Why\n\n- a\n' })).toEqual([]);
  });

  it('asks for the table when the branch has none', () => {
    expect(check({ [SPEC]: TWO_BEHAVIOURS })).toEqual([
      `[feature-records]   - the test of each behaviour. ${SPEC} lists 2. Walk them one by one, find the test that goes red when the behaviour is false, and write the ones missing. Then write ${TABLE} as the table | Behaviour | Test file | Test title |, each first cell opening on the rank of the behaviour in the list, 1 to 2. When no test can hold one, its file reads "visual" or "structural" and its title says what does.`,
    ]);
  });

  it('accepts one row a behaviour, held by a test, the browser or the structure', () => {
    expect(checkRows(HELD, '| 2 | visual | the refusal shows |')).toEqual([]);
    expect(checkRows(HELD, '| 2 | structural | one constant |', HELD)).toEqual([]);
    expect(checkRows(HELD, `| 2 | ${TEST} | says a \\| b |`)).toEqual([]);
  });

  it('names the behaviours no row holds, however many rows there are', () => {
    expect(checkRows(HELD, HELD)).toEqual([
      `[feature-records]   - the test of each behaviour. ${SPEC} lists 2, and ${TABLE} has no row for 2.`,
    ]);
    expect(checkRows('| 3 | visual | seen |').join('\n')).toContain('has no row for 1, 2.');
  });

  it('names a row cut short, and reads no sentence as a row', () => {
    expect(checkRows(HELD, '| 2 | visual | seen |', '|', 'The table ends here |')).toEqual([
      `[feature-records]   - a test that exists. ${TABLE} says "" in  holds "", and that file holds no such title.`,
    ]);
    expect(checkRows(HELD, '| 2').join('\n')).toContain('says "" in  holds "2"');
  });

  it.each([
    ['a title the file does not hold', TEST, 'opens twice'],
    ['a file that does not exist', 'apps/pragma/site/src/Gone.test.tsx', 'opens with a code'],
    ['no title', TEST, ''],
    ['no reason', 'visual', ''],
  ])('names a row with %s', (_what, file, title) => {
    expect(checkRows(HELD, `| 2 | ${file} | ${title} |`)).toEqual([
      `[feature-records]   - a test that exists. ${TABLE} says "${title}" in ${file} holds "2", and that file holds no such title.`,
    ]);
  });
});
