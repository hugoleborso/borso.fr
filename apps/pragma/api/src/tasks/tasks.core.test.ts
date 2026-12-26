import { describe, expect, it } from 'vitest';
import { describeTaskCreatedEvent } from './tasks.core';

// @FollowsBlueprint test-pure-unit
describe('describeTaskCreatedEvent', () => {
  it('says whether the created task names a session', () => {
    expect(describeTaskCreatedEvent({ kind: 'ok', task: { sessionId: 'session' } })).toEqual({
      event: 'task_created',
      hasSession: true,
    });
    expect(describeTaskCreatedEvent({ kind: 'ok', task: { sessionId: null } })).toEqual({
      event: 'task_created',
      hasSession: false,
    });
  });

  it('records nothing for a refused write', () => {
    expect(describeTaskCreatedEvent({ kind: 'session-not-found' })).toBeNull();
  });
});
