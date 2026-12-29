import { describe, expect, it } from 'vitest';
import {
  composeWireKey,
  indexOwnStarts,
  listChangedWires,
  listUngradedLines,
} from './changed-wires.core.ts';

function listOn(source: string, first: number, last = first): readonly string[] {
  return listChangedWires('Screen.tsx', source, [{ first, last }]).map(composeWireKey);
}

// @FollowsBlueprint test-pure-unit
describe('listChangedWires', () => {
  it.each([
    ['a call', 'save();', ['statement 1:0-1:7']],
    ['an assignment', 'a = b;', ['statement 1:0-1:6']],
    ['an awaited call', 'await save();', ['statement 1:0-1:13']],
    ['a refusal', 'throw error;', ['statement 1:0-1:12']],
    ['a value', 'const a = b;', ['value 1:10-1:11']],
    ['a value between brackets', 'const a = (b);', ['value 1:11-1:12']],
    ['each name of a declaration', 'let a = b, c;', ['value 1:8-1:9']],
    ['a property', 'save({ a });', ['statement 1:0-1:12', 'property 1:7-1:8']],
    ['an object copied into another, whole', 'save({ ...a });', ['statement 1:0-1:15']],
    ['an attribute', '<A b />;', ['statement 1:0-1:8', 'attribute 1:3-1:4']],
    ['an element in another', '<A><b /></A>;', ['statement 1:0-1:13', 'element 1:3-1:8']],
    ['an element in a fragment', '<><b /></>;', ['statement 1:0-1:11', 'element 1:2-1:7']],
    ['the test of an if', 'if (a) {}', ['condition 1:4-1:5']],
    ['the test of a ternary', 'throw a ? b : c;', ['statement 1:0-1:16', 'condition 1:6-1:7']],
    ['each item of a list', '[a, ...b];', ['statement 1:0-1:10', 'item 1:1-1:2']],
    ['a call chained on another', 'a().b();', ['statement 1:0-1:8', 'link 1:0-1:7']],
    ['a call chained on a new object', 'new A().b();', ['statement 1:0-1:12', 'link 1:0-1:11']],
    [
      'a value and the call that ends it',
      'const a = b().c();',
      ['value 1:10-1:17', 'link 1:10-1:17'],
    ],
    ['the default of a parameter', 'function f(a = b) {}', ['value 1:15-1:16']],
    ['the default of a property', 'function f({ a = b }) {}', ['value 1:17-1:18']],
    ['the value of a class field', 'class A { a = b; }', ['value 1:14-1:15']],
    ['the label of a case', 'switch (a) { case b: }', ['value 1:18-1:19']],
    ['a return with no value', 'function f() { return; }', ['statement 1:15-1:22']],
    ['a step to the next turn', 'for (;;) { continue; }', ['statement 1:11-1:20']],
    ['a way out of a loop', 'for (;;) { break; }', ['statement 1:11-1:17']],
    ['the list a loop reads', 'for (const a of b) {}', ['list 1:16-1:17']],
    ['a call on a name, whole', 'a.b();', ['statement 1:0-1:6']],
    ['an object built from a call, whole', 'new (a().b)();', ['statement 1:0-1:14']],
    ['a call on a call, whole', 'a()();', ['statement 1:0-1:6']],
  ])('cuts %s', (_what, source, keys) => {
    expect(listOn(source, 1)).toEqual(keys);
  });

  it.each(['&&', '||', '===', '!==', '==', '!=', '<', '<=', '>', '>='])(
    'turns a %s true and false',
    (operator) => {
      expect(listOn(`f(a ${operator} b)`, 1)).toEqual([
        `statement 1:0-1:${String(7 + operator.length)}`,
        `condition 1:2-1:${String(6 + operator.length)}`,
      ]);
    },
  );

  it.each([
    ['the start of a loop', 'for (a = b;;) {}'],
    ['an import', "import a from 'a';"],
    ['a type', 'type A = { b: string };'],
    ['what a pattern reads', 'function f({ a }) {}'],
    ['a sum in a loop', 'while (a) {}'],
    ['the list of names a loop reads', 'for (const a in b) {}'],
  ])('leaves %s', (_what, source) => {
    expect(listOn(source, 1)).toEqual([]);
  });

  it('cuts an answer, and never the sum inside it', () => {
    expect(listOn('function f() { return a + b; }', 1)).toEqual(['statement 1:15-1:28']);
  });

  const HOOK = `useMutation({
  onSuccess: () => {
    refresh();
    say(
      hello,
    );
  },
  onError,
});`;

  it('grades every wire that starts on a changed line', () => {
    expect(listOn(HOOK, 2, 3)).toEqual(['property 2:2-7:3', 'statement 3:4-3:14']);
  });

  it('grades the smallest wire that holds a changed line in its middle', () => {
    expect(listOn(HOOK, 5)).toEqual(['statement 4:4-6:6']);
    expect(listOn(HOOK, 7)).toEqual(['property 2:2-7:3']);
    expect(listOn(HOOK, 9)).toEqual(['statement 1:0-9:3']);
  });

  it('grades the call of a chain written on the changed line', () => {
    const query = 'const a = from(t)\n  .where(b)\n  .limit(\n    c,\n  );';

    expect(listOn(query, 2)).toEqual(['link 1:10-2:11']);
    expect(listOn(query, 4)).toEqual(['link 1:10-5:3']);
    expect(listOn(query, 1)).toEqual(['value 1:10-5:3']);
  });

  it('grades nothing for a line outside every wire', () => {
    expect(listOn('function f() {\n  a();\n}\n', 3)).toEqual([]);
  });

  it('reads each changed range', () => {
    const ranges = [
      { first: 3, last: 3 },
      { first: 8, last: 8 },
    ];

    expect(listChangedWires('a.ts', HOOK, ranges).map(composeWireKey)).toEqual([
      'statement 3:4-3:14',
      'property 8:2-8:9',
    ]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('indexOwnStarts', () => {
  it('places a call chained on another where its name starts, and the others at their start', () => {
    const wires = listChangedWires('a.ts', 'const a = from(t)\n  .where(b);', [
      { first: 1, last: 2 },
    ]);

    expect(indexOwnStarts(wires)).toEqual({
      'value 1:10-2:11': { line: 1, column: 10 },
      'link 1:10-2:11': { line: 2, column: 3 },
    });
  });
});

function listUngraded(source: string): readonly number[] {
  const last = source.split('\n').length;
  return listUngradedLines('Screen.tsx', source, [{ first: 1, last }]);
}

// @FollowsBlueprint test-pure-unit
describe('listUngradedLines', () => {
  it.each([
    ['the head of a switch', 'switch (a) {}'],
    ['the last case of a switch', 'switch (save()) {\n  default:\n}', 2],
    ['the head of a switch, and none of its cases', 'switch (a) {\n  case b:\n}'],
    ['the head of a loop', 'while (a) {}'],
    ['a base class', 'class A extends B {}'],
    ['a list of values', 'enum A { B }'],
    ['an exported call', 'export default define();'],
  ])('names %s, which no cut removes', (_what, source, count = 1) => {
    expect(listUngraded(source)).toHaveLength(count);
  });

  it.each([
    ['an import', "import a from 'a';"],
    ['a re-export', "export { a as b } from 'a';\nexport * from 'b';"],
    ['an export', 'export { a as b };'],
    ['a type', 'type A = { b: string };\ninterface B { a: A }'],
    ['an overload', 'function f(a: A): B;'],
    ['the line that names a program', '#!/usr/bin/env node'],
    ['a comment and a bracket', '// a\n\n{\n}'],
    [
      'the head of a function',
      'export function f<A>(a: B<C>, { b, c: { d }, ...e }: F, [g]: H): I {}',
    ],
    ['the head of a class', 'export class A implements B {\n  private c: D;\n  e(f: G): H {}\n}'],
    ['a name with no value', 'let a: B;'],
    ['a refusal caught', 'try {\n} catch (error) {\n} finally {\n}'],
    ['the head of a loop on a list', 'for (const [a, { b }] of c) {}'],
    ['a list of types given to a call', 'const a = f<B>();'],
    ['a line a cut holds', 'save(\n  a,\n  () => b,\n);'],
    ['a function with no body of its own', 'const a = () =>\n  b;'],
  ])('leaves %s', (_what, source) => {
    expect(listUngraded(source)).toEqual([]);
  });

  it('names a line of a function, though a cut removes the whole function', () => {
    const inside = 'const a = () => {\n  switch (b) {}\n};';

    expect(listChangedWires('a.ts', inside, [{ first: 2, last: 2 }])).toHaveLength(1);
    expect(listUngraded(inside)).toEqual([2]);
    expect(listUngraded('const a = class {\n  @b c() {}\n};')).toEqual([2]);
    expect(listUngraded('const a = (\n  b = c,\n) => d;')).toEqual([]);
  });

  it('reads the changed lines alone', () => {
    const source = 'while (a) {}\nwhile (b) {}\nwhile (c) {}';
    const changed = [
      { first: 1, last: 1 },
      { first: 3, last: 3 },
    ];

    expect(listUngradedLines('a.ts', source, changed)).toEqual([1, 3]);
  });
});
