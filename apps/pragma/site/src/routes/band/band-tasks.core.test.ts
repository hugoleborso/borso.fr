import { describe, expect, it } from 'vitest';
import {
  BLANK_TASK_FORM,
  blankTaskFormFor,
  closeTaskDraft,
  findAssignee,
  findSongTitle,
  findTaskGroup,
  formValuesFromTask,
  groupTasksByMember,
  isDueDateLate,
  isOwnTasksView,
  linkedIdFromValue,
  type MemberShape,
  nameTaskSent,
  newTaskDraftKey,
  payloadFromFormValues,
  readBandView,
  refuseTaskDraft,
  resumeTaskDraft,
  selectFormAfterDeletion,
  selectTaskChange,
  selectTasksOfMember,
  selectTasksOfSession,
  type TaskShape,
  toDateInputValue,
  toIsoDueDate,
  UNASSIGNED_COLUMN_COLOR,
} from './band-tasks.core';

const MEMBERS: readonly MemberShape[] = [
  { id: 'member-1', firstName: 'Alma', color: '#e07a5f' },
  { id: 'member-2', firstName: 'Bo', color: '#81b29a' },
];

function task(overrides: Partial<TaskShape> = {}): TaskShape {
  return {
    id: 'task-1',
    title: 'Buy strings',
    notes: '',
    status: 'todo',
    assigneeId: null,
    songId: null,
    sessionId: null,
    dueDate: null,
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('groupTasksByMember', () => {
  it('gives every member a column, empty ones included', () => {
    const groups = groupTasksByMember(
      [task({ id: 'a', assigneeId: 'member-1' })],
      MEMBERS,
      'Unassigned',
    );

    expect(groups).toHaveLength(2);
    expect(groups[0]?.memberName).toBe('Alma');
    expect(groups[0]?.tasks.map((entry) => entry.id)).toEqual(['a']);
    expect(groups[1]?.memberName).toBe('Bo');
    expect(groups[1]?.tasks).toEqual([]);
  });

  it('counts only what is still open', () => {
    const groups = groupTasksByMember(
      [
        task({ id: 'a', assigneeId: 'member-1', status: 'done' }),
        task({ id: 'b', assigneeId: 'member-1', status: 'doing' }),
      ],
      MEMBERS,
      'Unassigned',
    );

    expect(groups[0]?.openCount).toBe(1);
  });

  it('adds the unassigned column only when something is unassigned', () => {
    expect(
      groupTasksByMember([task({ assigneeId: 'member-2' })], MEMBERS, 'Unassigned'),
    ).toHaveLength(2);

    const withOrphan = groupTasksByMember([task({ id: 'orphan' })], MEMBERS, 'Unassigned');
    expect(withOrphan).toHaveLength(3);
    expect(withOrphan[2]).toMatchObject({
      memberId: null,
      memberName: 'Unassigned',
      memberColor: UNASSIGNED_COLUMN_COLOR,
      openCount: 1,
    });
  });
});

describe('selectTasksOfSession', () => {
  it('keeps the tasks linked to that session', () => {
    const tasks = [task({ id: 'a', sessionId: 'session-1' }), task({ id: 'b' })];
    expect(selectTasksOfSession(tasks, 'session-1').map((entry) => entry.id)).toEqual(['a']);
    expect(selectTasksOfSession(tasks, 'session-2')).toEqual([]);
  });
});

describe('blankTaskFormFor', () => {
  it('opens a blank form already linked to the session it was opened from', () => {
    expect(blankTaskFormFor('session-1')).toEqual({ ...BLANK_TASK_FORM, sessionId: 'session-1' });
    expect(blankTaskFormFor(null)).toEqual(BLANK_TASK_FORM);
  });
});

describe('newTaskDraftKey', () => {
  it('keeps one new-task draft per session it was opened from', () => {
    expect(newTaskDraftKey(null)).toBe('new');
    expect(newTaskDraftKey('session-1')).toBe('new:session-1');
  });
});

describe('findAssignee', () => {
  it('names the member a task is assigned to, with their colour', () => {
    expect(findAssignee(MEMBERS, 'member-2')).toEqual({ name: 'Bo', color: '#81b29a' });
    expect(findAssignee(MEMBERS, null)).toBeNull();
    expect(findAssignee(MEMBERS, 'member-9')).toBeNull();
  });
});

describe('findSongTitle', () => {
  const songs = [{ id: 'song-1', title: 'Runaway Sun' }];

  it('answers the title a task points at, and null when it points nowhere', () => {
    expect(findSongTitle(songs, 'song-1')).toBe('Runaway Sun');
    expect(findSongTitle(songs, null)).toBeNull();
    expect(findSongTitle(songs, 'song-9')).toBeNull();
  });
});

describe('selectFormAfterDeletion', () => {
  it('clears the form only when the deleted task is the one it holds', () => {
    expect(selectFormAfterDeletion('task-1', 'task-1')).toBe('clear-form');
    expect(selectFormAfterDeletion('task-1', 'task-2')).toBe('keep-form');
    expect(selectFormAfterDeletion(null, 'task-1')).toBe('keep-form');
  });
});

describe('the due date the form reads and writes', () => {
  it('shows a stored timestamp as a date, and writes a date back at midday UTC', () => {
    expect(toDateInputValue('2026-05-01T12:00:00.000Z')).toBe('2026-05-01');
    expect(toDateInputValue(null)).toBe('');
    expect(toIsoDueDate('2026-05-01')).toBe('2026-05-01T12:00:00.000Z');
    expect(toIsoDueDate('')).toBeNull();
  });
});

describe('formValuesFromTask', () => {
  it('opens a task in the form it is edited through', () => {
    expect(
      formValuesFromTask(
        task({ status: 'doing', assigneeId: 'member-1', dueDate: '2026-05-01T12:00:00.000Z' }),
      ),
    ).toEqual({
      title: 'Buy strings',
      notes: '',
      status: 'doing',
      assigneeId: 'member-1',
      songId: null,
      sessionId: null,
      dueDate: '2026-05-01',
    });
  });
});

describe('payloadFromFormValues', () => {
  it('trims the title and refuses a form that carries none', () => {
    expect(
      payloadFromFormValues({
        ...BLANK_TASK_FORM,
        title: '  Buy strings ',
        sessionId: 'session-1',
      }),
    ).toMatchObject({
      title: 'Buy strings',
      sessionId: 'session-1',
      dueDate: null,
    });
    expect(payloadFromFormValues(BLANK_TASK_FORM)).toBeNull();
    expect(payloadFromFormValues({ ...BLANK_TASK_FORM, title: '   ' })).toBeNull();
  });
});

describe('readBandView', () => {
  it('reads the two views and falls back to My tasks', () => {
    expect(readBandView('everyone')).toBe('everyone');
    expect(readBandView('my')).toBe('my');
    expect(readBandView(null)).toBe('my');
    expect(readBandView('kanban')).toBe('my');
  });
});

describe('selectTasksOfMember', () => {
  it('keeps the member tasks in the order given, done ones included', () => {
    const tasks = [
      task({ id: 'a', assigneeId: 'member-1', status: 'doing' }),
      task({ id: 'b', assigneeId: 'member-2' }),
      task({ id: 'c', assigneeId: 'member-1', status: 'done' }),
    ];
    expect(selectTasksOfMember(tasks, 'member-1').map((row) => row.id)).toEqual(['a', 'c']);
  });

  it('lists nothing for an account with no member row', () => {
    expect(selectTasksOfMember([task({ assigneeId: null })], null)).toEqual([]);
  });
});

describe('isOwnTasksView', () => {
  it('knows My tasks from Everyone', () => {
    expect(isOwnTasksView('my')).toBe(true);
    expect(isOwnTasksView('everyone')).toBe(false);
  });
});

describe('findTaskGroup', () => {
  const groups = [
    {
      memberId: 'member-1',
      memberName: 'Ada',
      memberColor: UNASSIGNED_COLUMN_COLOR,
      openCount: 1,
      tasks: [],
    },
    {
      memberId: null,
      memberName: 'Unassigned',
      memberColor: UNASSIGNED_COLUMN_COLOR,
      openCount: 0,
      tasks: [],
    },
  ];

  it('finds the picked member, the unassigned tasks included', () => {
    expect(findTaskGroup(groups, 'member-1')?.memberName).toBe('Ada');
    expect(findTaskGroup(groups, null)?.memberName).toBe('Unassigned');
  });

  it('falls back to the first member, and to nothing with no group', () => {
    expect(findTaskGroup(groups, undefined)?.memberName).toBe('Ada');
    expect(findTaskGroup(groups, 'gone')?.memberName).toBe('Ada');
    expect(findTaskGroup([], undefined)).toBeNull();
  });
});

describe('resumeTaskDraft', () => {
  const seen = task({ title: 'Buy strings', notes: 'Nickel' });
  const now = task({ title: 'Buy picks', notes: 'Steel' });
  const opened = { values: formValuesFromTask(now), seen: now };
  const typed = { ...formValuesFromTask(seen), title: 'Buy sticks' };

  it('opens on the task as it is when no draft was kept', () => {
    expect(resumeTaskDraft(null, opened)).toBe(opened);
  });

  it('puts what was typed over the task as it is, and still names what was under the typing', () => {
    expect(resumeTaskDraft({ values: typed, seen, isRefused: false }, opened)).toEqual({
      values: { ...opened.values, title: 'Buy sticks' },
      seen: { ...now, title: 'Buy strings' },
    });
  });

  it('names the task as it is once its author was told of the refusal', () => {
    expect(resumeTaskDraft({ values: typed, seen, isRefused: true }, opened)).toEqual({
      values: { ...opened.values, title: 'Buy sticks' },
      seen: now,
    });
  });

  it('gives back the whole draft when either side holds no task to compare', () => {
    expect(resumeTaskDraft({ values: typed, seen: null }, opened)).toEqual({
      values: typed,
      seen: now,
    });
    expect(resumeTaskDraft({ values: typed, seen }, { ...opened, seen: null })).toEqual({
      values: typed,
      seen: null,
    });
  });

  it('gives back the whole draft of a new task', () => {
    const blank = { values: BLANK_TASK_FORM, seen: null };
    expect(resumeTaskDraft({ values: typed, seen: null, isRefused: false }, blank)).toEqual({
      values: typed,
      seen: null,
    });
  });
});

describe('closeTaskDraft', () => {
  const seen = task({ title: 'Buy strings' });
  const opened = { values: formValuesFromTask(seen), seen };
  const typed = { ...opened.values, title: 'Buy sticks' };

  it('names the task this opening showed, not the one an earlier draft saw', () => {
    const earlier = { values: typed, seen: task({ title: 'Buy picks' }), isRefused: true };
    expect(closeTaskDraft(seen, typed, earlier)).toEqual({
      values: typed,
      seen,
      isRefused: false,
    });
    expect(closeTaskDraft(seen, typed, null).isRefused).toBe(false);
  });

  it('remembers a refusal met during this opening', () => {
    const refused = { values: opened.values, seen, isRefused: true };
    expect(closeTaskDraft(seen, typed, refused)).toEqual({
      values: typed,
      seen,
      isRefused: true,
    });
    const sent = { ...refused, isRefused: false };
    expect(closeTaskDraft(seen, typed, sent).isRefused).toBe(false);
  });
});

describe('nameTaskSent', () => {
  const seen = task({ title: 'Buy strings', dueDate: '2026-05-01T08:00:00.000Z' });

  it('names what was sent of the fields that were sent, and the rest as it was seen', () => {
    const sent = { ...formValuesFromTask(seen), title: ' Buy sticks ' };
    expect(nameTaskSent(seen, sent)).toEqual({ ...seen, title: 'Buy sticks' });
  });

  it('names what was seen when nothing could be sent, and nothing of a new task', () => {
    const untitled = { ...formValuesFromTask(seen), title: ' ' };
    expect(nameTaskSent(seen, untitled)).toBe(seen);
    expect(nameTaskSent(null, formValuesFromTask(seen))).toBeNull();
  });
});

describe('refuseTaskDraft', () => {
  const seen = task({ title: 'Buy strings' });
  const sent = { values: formValuesFromTask(seen), seen: { ...seen, title: 'Buy sticks' } };

  it('takes back what was seen before the save, and keeps what was typed since', () => {
    const since = { values: { ...sent.values, notes: 'Steel' }, seen: sent.seen };
    expect(refuseTaskDraft(since, sent, seen)).toEqual({ ...since, seen, isRefused: true });
    expect(refuseTaskDraft(null, sent, seen)).toEqual({ ...sent, seen, isRefused: true });
  });

  it('leaves alone the draft of a later opening', () => {
    const later = { values: sent.values, seen };
    expect(refuseTaskDraft(later, sent, seen)).toBe(later);
  });
});

describe('linkedIdFromValue', () => {
  it('reads the empty choice as no link', () => {
    expect(linkedIdFromValue('')).toBeNull();
    expect(linkedIdFromValue('song-1')).toBe('song-1');
  });
});

describe('selectTaskChange', () => {
  it('sends the typed fields alone, and no due date that only changed its writing', () => {
    const seen = task({ dueDate: '2026-05-01T08:00:00.000Z' });
    const written = payloadFromFormValues({ ...formValuesFromTask(seen), notes: 'Steel' });
    expect(written).not.toBeNull();
    expect(selectTaskChange(written ?? seen, seen)).toEqual({ notes: 'Steel' });
  });
});

// @FollowsBlueprint test-pure-unit
describe('isDueDateLate', () => {
  it('holds past the due date, until the task is done', () => {
    expect(isDueDateLate({ status: 'todo', isOverdue: true })).toBe(true);
    expect(isDueDateLate({ status: 'done', isOverdue: true })).toBe(false);
    expect(isDueDateLate({ status: 'todo', isOverdue: false })).toBe(false);
  });
});
