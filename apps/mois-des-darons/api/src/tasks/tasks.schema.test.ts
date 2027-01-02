import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  taskVoteTable,
  taskIdParamSchema,
  taskLimitChangeSchema,
  taskLimitToolInputSchema,
  taskListToolInputSchema,
  taskProposalSchema,
  taskReferenceToolInputSchema,
  taskVoteToolInputSchema,
  voteSchema,
} from './tasks.schema';

function isProposalAccepted(overrides: Record<string, unknown>): boolean {
  return taskProposalSchema.safeParse({ title: 'Trier le garage', limit: 'once', ...overrides })
    .success;
}

function isAmountAccepted(points: number): boolean {
  return voteSchema.safeParse({ kind: 'points', points }).success;
}

// @FollowsBlueprint test-pure-unit
describe('taskProposalSchema', () => {
  it('trims the title and the detail', () => {
    expect(
      taskProposalSchema.parse({ title: '  Trier le garage ', detail: ' Tout ', limit: 'daily' }),
    ).toEqual({ title: 'Trier le garage', detail: 'Tout', limit: 'daily' });
  });

  it('takes a title of 1 to 80 characters', () => {
    expect(isProposalAccepted({ title: '   ' })).toBe(false);
    expect(isProposalAccepted({ title: 'a'.repeat(80) })).toBe(true);
    expect(isProposalAccepted({ title: 'a'.repeat(81) })).toBe(false);
  });

  it('reads a detail left out or empty as none', () => {
    const none = { title: 'Trier le garage', detail: null, limit: 'once' };
    expect(taskProposalSchema.parse({ title: 'Trier le garage', limit: 'once' })).toEqual(none);
    expect(
      taskProposalSchema.parse({ title: 'Trier le garage', detail: '  ', limit: 'once' }),
    ).toEqual(none);
  });

  it('takes a detail of 500 characters at most', () => {
    expect(isProposalAccepted({ detail: 'a'.repeat(500) })).toBe(true);
    expect(isProposalAccepted({ detail: 'a'.repeat(501) })).toBe(false);
  });

  it('takes the four limits and nothing beside them', () => {
    for (const limit of ['once', 'daily', 'weekly', 'unlimited']) {
      expect(isProposalAccepted({ limit })).toBe(true);
    }
    expect(isProposalAccepted({ limit: 'monthly' })).toBe(false);
    expect(isProposalAccepted({ proposedBy: 'someone-else' })).toBe(false);
  });
});

describe('taskLimitChangeSchema', () => {
  it('changes nothing but the limit', () => {
    const change = { limit: 'weekly', seen: { limit: 'once' } };
    expect(taskLimitChangeSchema.safeParse(change).success).toBe(true);
    expect(taskLimitChangeSchema.safeParse({ ...change, title: 'a' }).success).toBe(false);
  });

  it('asks for the limit its author saw', () => {
    expect(taskLimitChangeSchema.safeParse({ limit: 'weekly' }).success).toBe(false);
  });
});

describe('voteSchema', () => {
  it('takes a whole number of points from 1 to 100', () => {
    expect(isAmountAccepted(0)).toBe(false);
    expect(isAmountAccepted(1)).toBe(true);
    expect(isAmountAccepted(100)).toBe(true);
    expect(isAmountAccepted(101)).toBe(false);
    expect(isAmountAccepted(1.5)).toBe(false);
  });

  it('takes a refusal without points, and no points vote without an amount', () => {
    expect(voteSchema.safeParse({ kind: 'refusal' }).success).toBe(true);
    expect(voteSchema.safeParse({ kind: 'refusal', points: 5 }).success).toBe(false);
    expect(voteSchema.safeParse({ kind: 'points' }).success).toBe(false);
    expect(voteSchema.safeParse({ kind: 'points', points: 5, adminId: 'a' }).success).toBe(false);
  });
});

describe('taskIdParamSchema', () => {
  it('takes an identifier the database can read', () => {
    const id = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';
    expect(taskIdParamSchema.safeParse({ id }).success).toBe(true);
    expect(taskIdParamSchema.safeParse({ id: 'garage' }).success).toBe(false);
  });
});

describe('taskVoteTable', () => {
  it('holds one vote per admin and task', () => {
    const [primaryKey] = getTableConfig(taskVoteTable).primaryKeys;
    expect(primaryKey?.columns.map((column) => column.name)).toEqual(['task_id', 'admin_id']);
  });
});

describe('the input of the task tools', () => {
  it('lists every task or those of one status', () => {
    expect(taskListToolInputSchema.safeParse({}).success).toBe(true);
    expect(taskListToolInputSchema.safeParse({ status: 'voting' }).success).toBe(true);
    expect(taskListToolInputSchema.safeParse({ status: 'open' }).success).toBe(false);
    expect(taskListToolInputSchema.safeParse({ limit: 'once' }).success).toBe(false);
  });

  it('names a task and nothing the tool does not read', () => {
    const task = 'Trier le garage';
    expect(taskVoteToolInputSchema.safeParse({ task, points: 100 }).success).toBe(true);
    expect(taskVoteToolInputSchema.safeParse({ task, points: 101 }).success).toBe(false);
    expect(taskVoteToolInputSchema.safeParse({ task, points: 5, adminId: 'a' }).success).toBe(
      false,
    );
    expect(taskReferenceToolInputSchema.parse({ task: ` ${task} ` })).toEqual({ task });
    expect(taskReferenceToolInputSchema.safeParse({ task, reason: 'Trop facile' }).success).toBe(
      false,
    );
    const change = { task, limit: 'daily', seen: { limit: 'once' } };
    expect(taskLimitToolInputSchema.safeParse(change).success).toBe(true);
    expect(taskLimitToolInputSchema.safeParse({ ...change, points: 5 }).success).toBe(false);
    expect(taskLimitToolInputSchema.safeParse({ task, limit: 'daily' }).success).toBe(false);
  });
});
