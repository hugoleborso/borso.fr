import { describe, expect, it } from 'vitest';
import { confirmDeclaration, projectFeedForTool, projectSuccessForTool } from './success-tool.core';
import type { SuccessView } from './success-view.core';

const SUCCESS: SuccessView = {
  id: 'success-1',
  task: { id: 'task-1', title: 'Trier le garage' },
  declaredBy: { memberId: 'member-1', pseudo: 'Papa Poule', photoVersion: null },
  declaredAt: '2027-01-12T09:00:00.000Z',
  points: 37,
  proof: 'admins-only',
  isProofAdminsOnly: true,
  isRefused: false,
};

// @FollowsBlueprint test-pure-unit
describe('projectSuccessForTool', () => {
  it('names the task and the member, and tells of the proof only its access', () => {
    expect(projectSuccessForTool(SUCCESS)).toStrictEqual({
      id: 'success-1',
      task: 'Trier le garage',
      member: 'Papa Poule',
      declaredAt: '2027-01-12T09:00:00.000Z',
      points: 37,
      proof: 'admins-only',
      isRefused: false,
      refusalReason: undefined,
    });
  });

  it('keeps the reason of a refusal the view shows', () => {
    const refused = { ...SUCCESS, isRefused: true, refusalReason: 'Photo floue' };
    expect(projectSuccessForTool(refused)).toMatchObject({
      isRefused: true,
      refusalReason: 'Photo floue',
    });
  });
});

describe('projectFeedForTool', () => {
  it('gives one page and the total', () => {
    const feed = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ ...SUCCESS, id }));
    const page = projectFeedForTool(feed, { count: 2, skip: 1 });
    expect(page.total).toBe(5);
    expect(page.successes.map((success) => success.id)).toEqual(['b', 'c']);
  });
});

describe('confirmDeclaration', () => {
  it('answers what was written and what it is worth', () => {
    expect(confirmDeclaration(SUCCESS)).toEqual({
      id: 'success-1',
      task: 'Trier le garage',
      points: 37,
    });
  });
});
