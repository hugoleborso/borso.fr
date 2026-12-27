import { describe, expect, it } from 'vitest';
import type { ChangeOf, FieldChangeOf, SeenByAuthor } from './refused-changes.core';

interface Bar {
  readonly name?: string;
  readonly city?: string | null;
}

// @FollowsBlueprint test-pure-unit
describe('a change of a row', () => {
  it('refuses to type-check while a field it can send has no value seen', () => {
    // @ts-expect-error -- the city has no value seen, which is the type error this test pins
    const form: ChangeOf<Bar> = { name: 'Zinc', seen: { name: 'Bar' } };
    // @ts-expect-error -- a value seen that is undefined never reaches the server
    const unread: ChangeOf<Bar> = { name: 'Zinc', seen: { name: undefined, city: null } };
    // @ts-expect-error -- nothing says what the author saw
    const silent: ChangeOf<Bar> = { name: 'Zinc' };
    // @ts-expect-error -- the city is sent beside the name, and only the name was seen
    const field: FieldChangeOf<Bar> = { name: 'Zinc', city: 'Lyon', seen: { name: 'Bar' } };
    // @ts-expect-error -- the value seen is the one of another field
    const other: FieldChangeOf<Bar> = { name: 'Zinc', seen: { city: null } };
    expect([form, unread, silent, field, other]).toHaveLength(5);
  });

  it('takes every field seen, the one field sent, or the word for one tap', () => {
    const seen: SeenByAuthor<Bar> = { name: 'Bar', city: null };
    const form: ChangeOf<Bar> = { name: 'Zinc', seen };
    const tap: ChangeOf<Bar> = { name: 'Zinc', seen: 'as-shown' };
    const field: FieldChangeOf<Bar> = { name: 'Zinc', seen: { name: 'Bar' } };
    const tapped: FieldChangeOf<Bar> = { name: 'Zinc', city: 'Lyon', seen: 'as-shown' };
    expect([form, tap, field, tapped]).toHaveLength(4);
  });
});
