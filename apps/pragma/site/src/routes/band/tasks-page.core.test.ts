import { describe, expect, it } from 'vitest';
import type { TaskShape } from './band-tasks.core';
import { describeTasksPage } from './tasks-page.core';

const TASK: TaskShape = {
  id: 'task-1',
  title: 'Strings',
  notes: '',
  status: 'todo',
  assigneeId: 'anna',
  songId: null,
  sessionId: null,
  dueDate: null,
};
const GROUP = {
  memberId: 'anna',
  memberName: 'Anna',
  memberColor: '#ff0000',
  tasks: [TASK],
  openCount: 1,
};
const NOTHING = { pickedMember: null, list: null };

// @FollowsBlueprint test-pure-unit
describe('describeTasksPage', () => {
  const everyone = {
    outcome: 'read',
    isOwnTasksShown: false,
    ownTasks: [],
    pickedGroup: GROUP,
  } as const;

  it.each(['loading', 'unread'] as const)('shows no list while the tasks are %s', (outcome) => {
    expect(describeTasksPage({ ...everyone, outcome })).toEqual(NOTHING);
    expect(describeTasksPage({ ...everyone, outcome, isOwnTasksShown: true })).toEqual(NOTHING);
  });

  it('shows the own tasks with nobody to pick', () => {
    const own = { ...everyone, isOwnTasksShown: true, ownTasks: [TASK] };
    expect(describeTasksPage(own)).toEqual({
      pickedMember: null,
      list: { memberName: null, tasks: [TASK], emptyMessageKey: 'band.noTaskOfMine' },
    });
  });

  it('shows the tasks of the member picked, and nothing when nobody can be', () => {
    expect(describeTasksPage(everyone)).toEqual({
      pickedMember: { memberId: 'anna' },
      list: { memberName: 'Anna', tasks: [TASK], emptyMessageKey: 'tasks.emptyColumn' },
    });
    expect(describeTasksPage({ ...everyone, pickedGroup: null })).toEqual(NOTHING);
  });
});
