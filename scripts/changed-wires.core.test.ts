import { describe, expect, it } from 'vitest';
import { widenToWires } from './changed-wires.core.ts';

const SOURCE = `export function Screen({ a, b }) {
  if (
    a
  ) return null;
  const isReady = a &&
    b;
  const size = a +
    b;
  return (
    <Sheet
      isOpen={
        a
      }
      label="two
lines"
      onClose={() => {
        close();
      }}
      onOpen={function () {
        open();
      }}
    >
      {a
        ? b
        : null}
    </Sheet>
  );
}`;

function widen(first: number, last = first) {
  return widenToWires('Screen.tsx', SOURCE, [{ first, last }]);
}

// @FollowsBlueprint test-pure-unit
describe('widenToWires', () => {
  it.each([
    ['the first line of a condition', 5, [5, 6]],
    ['the last line of a condition', 6, [5, 6]],
    ['the first operand of a sum', 7, [7, 8]],
    ['the value of a flag', 12, [11, 13]],
    ['the end of a text', 15, [14, 15]],
    ['the opening of a handler', 16, [16, 18]],
    ['the end of a handler', 18, [16, 18]],
  ])('grades the whole wire that holds %s', (_what, line, [first, last]) => {
    expect(widen(line)).toEqual([{ first, last }]);
  });

  it.each([
    ['the body of a handler', 17],
    ['the body of a named handler', 20],
    ['a branch of a condition', 24],
    ['the test of an if on its own line', 3],
    ['a line outside every wire', 1],
  ])('keeps to %s', (_what, line) => {
    expect(widen(line)).toEqual([{ first: line, last: line }]);
  });

  it('never narrows a change, and widens each on its own', () => {
    expect(widen(4, 12)).toEqual([{ first: 4, last: 13 }]);
    expect(
      widenToWires('Screen.tsx', SOURCE, [
        { first: 6, last: 6 },
        { first: 12, last: 12 },
      ]),
    ).toEqual([
      { first: 5, last: 6 },
      { first: 11, last: 13 },
    ]);
  });

  it.each([
    ['a call', 'save({\n  id,\n});', 2, [1, 3]],
    ['an awaited call', 'await save(\n  id,\n);', 2, [1, 3]],
    ['a handler with no body', 'const a = <A onClose={() =>\n  save(id)\n} />;', 2, [1, 3]],
    ['what an effect reads', 'useEffect(() => {\n  a();\n}, [\n  id,\n]);', 4, [1, 5]],
    ['one call of an effect', 'useEffect(() => {\n  a();\n  b();\n}, []);', 2, [2, 2]],
  ])('grades %s whole, and never the rest of a body', (_what, source, line, [first, last]) => {
    expect(widenToWires('a.tsx', source, [{ first: line, last: line }])).toEqual([{ first, last }]);
  });

  it('widens to a test written over two lines', () => {
    const source = 'if (isOpen(\n  a)) b();\nconst c = isOpen(\n  a) ? 1 : 2;\n';

    expect(widenToWires('a.tsx', source, [{ first: 2, last: 2 }])).toEqual([{ first: 1, last: 2 }]);
    expect(widenToWires('a.tsx', source, [{ first: 4, last: 4 }])).toEqual([{ first: 3, last: 4 }]);
  });
});
