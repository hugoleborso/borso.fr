import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  memberTaskTable,
  successDeclarationSchema,
  successIdParamSchema,
  successRefusalSchema,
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
