import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  followSessionInputSchema,
  routineRunTable,
  startSessionInputSchema,
} from './routine.schema';

describe('routineRunTable', () => {
  it('holds the five columns of a routine run, the address alone optional', () => {
    const { name, columns } = getTableConfig(routineRunTable);
    expect(name).toBe('routine_run');
    expect(
      columns.map((column) => [column.name, column.getSQLType(), column.notNull, column.primary]),
    ).toEqual([
      ['id', 'uuid', true, true],
      ['fired_at', 'timestamp with time zone', true, false],
      ['trigger', 'text', true, false],
      ['subject', 'text', true, false],
      ['session_url', 'text', false, false],
    ]);
  });
});

describe('startSessionInputSchema', () => {
  it.each([
    ['an instruction', 'Range mes mails', true],
    ['an empty instruction', '', false],
    ['an instruction of blanks only', '   ', false],
    ['4000 characters', 'a'.repeat(4_000), true],
    ['4001 characters', 'a'.repeat(4_001), false],
    ['a NUL character', `a${String.fromCodePoint(0)}b`, false],
    ['several lines', 'Range\nmes mails', true],
  ])('reads %s as accepted: %s', (_label, instruction, isAccepted) => {
    expect(startSessionInputSchema.safeParse({ instruction }).success).toBe(isAccepted);
  });

  it('trims the instruction before measuring it', () => {
    expect(startSessionInputSchema.parse({ instruction: `  ${'a'.repeat(4_000)}  ` })).toEqual({
      instruction: 'a'.repeat(4_000),
    });
  });
});

describe('followSessionInputSchema', () => {
  it('takes the uuid a started session answered', () => {
    expect(
      followSessionInputSchema.safeParse({ id: '5f2c7d0e-3b1a-4c2e-9f4d-1a2b3c4d5e6f' }).success,
    ).toBe(true);
    expect(followSessionInputSchema.safeParse({ id: 'run-1' }).success).toBe(false);
  });
});
