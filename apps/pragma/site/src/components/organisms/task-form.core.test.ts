import { describe, expect, it } from 'vitest';
import { BLANK_TASK_FORM } from '../../routes/band/band-tasks.core';
import { selectDraftToKeep, TASK_STATUS_ICON } from './task-form.core';

// @FollowsBlueprint test-pure-unit
describe('selectDraftToKeep', () => {
  const values = { ...BLANK_TASK_FORM, title: 'Book the room' };
  const CLOSED = { isDirty: true, values };

  it('keeps what was typed and not saved', () => {
    expect(selectDraftToKeep(CLOSED, null, null, null)).toEqual({
      values,
      seen: null,
      isRefused: false,
    });
    expect(selectDraftToKeep(CLOSED, BLANK_TASK_FORM, null, null)).not.toBeNull();
  });

  it('keeps nothing of a form left untouched or already saved', () => {
    expect(selectDraftToKeep({ ...CLOSED, isDirty: false }, null, null, null)).toBeNull();
    expect(selectDraftToKeep(CLOSED, values, null, null)).toBeNull();
  });
});

describe('TASK_STATUS_ICON', () => {
  it('draws each status apart', () => {
    expect(TASK_STATUS_ICON).toEqual({ todo: 'tasks', doing: 'play', done: 'check' });
  });
});
