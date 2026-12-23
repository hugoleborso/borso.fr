import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  memberTaskTable,
  successDeclarationSchema,
  successDeclarationToolInputSchema,
  successIdParamSchema,
  successListToolInputSchema,
  successRefusalSchema,
  successRefusalToolInputSchema,
} from './successes.schema';

const TASK_ID = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';

function isReasonAccepted(reason: string): boolean {
  return successRefusalSchema.safeParse({ reason }).success;
}

// @FollowsBlueprint test-pure-unit
describe('successDeclarationSchema', () => {
  it('takes a declaration with a photo or without', () => {
    const without = { taskId: TASK_ID, isProofAdminsOnly: false };
    expect(successDeclarationSchema.parse(without)).toEqual(without);
    const withProof = { ...without, proofKey: 'proofs/member-1/one.jpg' };
    expect(successDeclarationSchema.parse(withProof)).toEqual(withProof);
  });

  it('refuses points or a member sent by the browser', () => {
    const declaration = { taskId: TASK_ID, isProofAdminsOnly: false };
    expect(successDeclarationSchema.safeParse({ ...declaration, points: 100 }).success).toBe(false);
    expect(successDeclarationSchema.safeParse({ ...declaration, memberId: 'x' }).success).toBe(
      false,
    );
  });
});

describe('successRefusalSchema', () => {
  it('needs a reason of 1 to 280 characters, spaces around it left out', () => {
    expect(successRefusalSchema.parse({ reason: ' Photo floue ' })).toEqual({
      reason: 'Photo floue',
    });
    expect(isReasonAccepted('   ')).toBe(false);
    expect(isReasonAccepted('a'.repeat(280))).toBe(true);
    expect(isReasonAccepted('a'.repeat(281))).toBe(false);
  });
});

describe('successIdParamSchema', () => {
  it('refuses what is not an identifier', () => {
    expect(successIdParamSchema.safeParse({ id: 'garage' }).success).toBe(false);
  });
});

describe('memberTaskTable', () => {
  it('holds one row per member and task, which their declarations wait on', () => {
    const [primaryKey] = getTableConfig(memberTaskTable).primaryKeys;
    expect(primaryKey?.columns.map((column) => column.name)).toEqual(['task_id', 'member_id']);
  });
});

describe('successListToolInputSchema', () => {
  it('reads the 20 newest unless told otherwise, and 50 at most', () => {
    expect(successListToolInputSchema.parse({})).toEqual({ count: 20, skip: 0 });
    expect(successListToolInputSchema.safeParse({ count: 50 }).success).toBe(true);
    expect(successListToolInputSchema.safeParse({ count: 51 }).success).toBe(false);
    expect(successListToolInputSchema.safeParse({ count: 0 }).success).toBe(false);
    expect(successListToolInputSchema.safeParse({ skip: -1 }).success).toBe(false);
    expect(successListToolInputSchema.safeParse({ page: 2 }).success).toBe(false);
  });
});

describe('successDeclarationToolInputSchema', () => {
  it('names a task by its title or identifier', () => {
    expect(successDeclarationToolInputSchema.parse({ task: ' Trier le garage ' })).toEqual({
      task: 'Trier le garage',
    });
    expect(successDeclarationToolInputSchema.safeParse({ task: ' ' }).success).toBe(false);
    expect(successDeclarationToolInputSchema.safeParse({ task: 'a'.repeat(81) }).success).toBe(
      false,
    );
  });

  it('refuses a photo, so an assistant never believes it sent one', () => {
    expect(
      successDeclarationToolInputSchema.safeParse({
        task: TASK_ID,
        proofKey: 'proofs/member-1/one.jpg',
      }).success,
    ).toBe(false);
  });
});

describe('successRefusalToolInputSchema', () => {
  it('needs the identifier of a success and a reason, and nothing else', () => {
    const refusal = { success: TASK_ID, reason: 'Photo floue' };
    expect(successRefusalToolInputSchema.safeParse(refusal).success).toBe(true);
    expect(successRefusalToolInputSchema.safeParse({ ...refusal, reason: ' ' }).success).toBe(
      false,
    );
    expect(successRefusalToolInputSchema.safeParse({ ...refusal, success: 'x' }).success).toBe(
      false,
    );
    expect(successRefusalToolInputSchema.safeParse({ ...refusal, task: 'x' }).success).toBe(false);
  });
});
