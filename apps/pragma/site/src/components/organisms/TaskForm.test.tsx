// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { deferred } from '../../lib/queries/queries.test-utils';
import { pressEscapeInSheet, tapSheetScrim } from '../molecules/sheet.test-utils';
import type { TaskShape } from '../../routes/band/band-tasks.core';
import { TaskForm, type TaskFormProps, type TaskFormValues } from './TaskForm';

const BLANK: TaskFormValues = {
  title: '',
  notes: '',
  status: 'todo',
  assigneeId: null,
  songId: null,
  sessionId: null,
  dueDate: '',
};
const SONGS = [
  { id: 'song-cover', title: 'Psycho Killer' },
  { id: 'song-original', title: 'Runaway Sun' },
];
const SESSIONS = [{ id: 'session-1', label: 'Practice · Wed 28 Oct 2026' }];
const TYPED_TITLE = 'Imprimer les setlists';
const MEMBERS = [
  { id: 'member-1', firstName: 'Ada', color: '#c0392b' },
  { id: 'member-2', firstName: 'Bo', color: '#2d5fa0' },
];

function renderTaskForm(
  draftKey: string,
  values: TaskFormValues = BLANK,
  members: typeof MEMBERS = [],
  seen: TaskShape | null = null,
) {
  const onClose = vi.fn();
  const onSubmit = vi.fn(async (): Promise<void> => undefined);
  const view = render(
    <TaskForm
      draftKey={draftKey}
      values={values}
      seen={seen}
      isEditing={draftKey !== 'new'}
      members={members}
      songs={SONGS}
      sessions={SESSIONS}
      onSubmit={onSubmit}
      onClose={onClose}
    />,
  );
  return { ...view, onClose, onSubmit };
}

function typeTitle(title: string): void {
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: title } });
}

function readTitle(): string {
  const field = screen.getByLabelText('Title');
  return field instanceof HTMLInputElement ? field.value : '';
}

function closeByEscape(): void {
  pressEscapeInSheet();
}

// @FollowsBlueprint test-component-render
describe('the task sheet links', () => {
  afterEach(() => {
    cleanup();
  });

  it('scrolls the members alone when a large band does not fit, never the fields', () => {
    renderTaskForm('task-band', BLANK, MEMBERS);
    const list = screen.getByRole('list', { name: 'Assignee' });
    expect(list.classList.contains('overflow-y-auto')).toBe(true);
    expect(list.contains(screen.getByRole('button', { name: /Bo/ }))).toBe(true);
    expect(list.contains(screen.getByLabelText('Song'))).toBe(false);
    expect(list.closest('[data-fits-sheet]')).not.toBeNull();
  });

  it('offers every song, not only the compositions', () => {
    renderTaskForm('task-songs');
    const options = Array.from(screen.getByLabelText('Song').querySelectorAll('option')).map(
      (option) => option.textContent,
    );
    expect(options).toEqual(['No song', 'Psycho Killer', 'Runaway Sun']);
  });

  it('offers no song and no session field while their lists are unread', () => {
    render(
      <TaskForm
        draftKey="task-unread"
        values={{ ...BLANK, songId: 'song-cover' }}
        seen={null}
        isEditing
        members={[]}
        songs={undefined}
        sessions={undefined}
        onSubmit={async () => undefined}
        onClose={() => undefined}
      />,
    );
    expect(document.body.textContent).not.toMatch(/No song|No session/);
  });

  it('puts the linked song and the linked session on one row', () => {
    renderTaskForm('task-row');
    const row = screen.getByLabelText('Song').closest('.grid-cols-2');
    expect(row).not.toBeNull();
    expect(row?.contains(screen.getByLabelText('Session'))).toBe(true);
  });

  it('opens already linked to the session it was opened from', () => {
    renderTaskForm('new:session-1', { ...BLANK, sessionId: 'session-1' });
    const field = screen.getByLabelText('Session');
    expect(field instanceof HTMLSelectElement ? field.value : null).toBe('session-1');
  });
});

describe('a task sheet whose choices are deleted while it is open', () => {
  afterEach(() => {
    cleanup();
  });

  const LINKED = {
    ...BLANK,
    title: TYPED_TITLE,
    assigneeId: 'member-1',
    songId: 'song-cover',
    sessionId: 'session-1',
  };

  function renderWithLists(
    draftKey: string,
    lists: Pick<TaskFormProps, 'members' | 'songs' | 'sessions'>,
  ) {
    const onSubmit = vi.fn(async (): Promise<void> => undefined);
    render(
      <TaskForm
        draftKey={draftKey}
        values={LINKED}
        seen={null}
        isEditing
        {...lists}
        onSubmit={onSubmit}
        onClose={() => undefined}
      />,
    );
    return onSubmit;
  }

  async function save(onSubmit: ReturnType<typeof renderWithLists>): Promise<void> {
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
  }

  it('shows no choice in their place, and saves none', async () => {
    const onSubmit = renderWithLists('task-gone', {
      members: MEMBERS.slice(1),
      songs: [],
      sessions: [],
    });
    const unassigned = screen.getByRole('button', { name: 'Unclaimed' });
    expect(unassigned.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByLabelText<HTMLSelectElement>('Song').value).toBe('');
    expect(screen.getByLabelText<HTMLSelectElement>('Session').value).toBe('');
    await save(onSubmit);
    expect(onSubmit).toHaveBeenCalledWith(
      {
        ...LINKED,
        assigneeId: null,
        songId: null,
        sessionId: null,
      },
      null,
    );
  });

  it('saves them as they are while their lists are unread, or still hold them', async () => {
    const unread = renderWithLists('task-unread-lists', {
      members: undefined,
      songs: undefined,
      sessions: undefined,
    });
    await save(unread);
    expect(unread).toHaveBeenCalledWith(LINKED, null);
    cleanup();
    const listed = renderWithLists('task-listed', {
      members: MEMBERS,
      songs: SONGS,
      sessions: SESSIONS,
    });
    await save(listed);
    expect(listed).toHaveBeenCalledWith(LINKED, null);
  });
});

describe('the task sheet assignee picker', () => {
  afterEach(() => {
    cleanup();
  });

  it('writes each member’s first name beside their avatar, named once for a screen reader', () => {
    renderTaskForm('new', BLANK, MEMBERS);
    for (const member of MEMBERS) {
      const chip = screen.getByRole('button', { name: member.firstName });
      expect(screen.getByText(member.firstName).closest('button')).toBe(chip);
    }
  });
});

describe('a task sheet draft', () => {
  afterEach(() => {
    cleanup();
  });

  it('is kept after Escape and shown on reopening', () => {
    const first = renderTaskForm('task-escape');
    typeTitle(TYPED_TITLE);
    closeByEscape();
    expect(first.onClose).toHaveBeenCalled();
    first.unmount();
    renderTaskForm('task-escape');
    expect(readTitle()).toBe(TYPED_TITLE);
  });

  it('is kept after a click on the backdrop', () => {
    const first = renderTaskForm('task-backdrop');
    typeTitle(TYPED_TITLE);
    tapSheetScrim();
    expect(first.onClose).toHaveBeenCalled();
    first.unmount();
    renderTaskForm('task-backdrop');
    expect(readTitle()).toBe(TYPED_TITLE);
  });

  it('is gone once saved, so New task opens blank', async () => {
    const first = renderTaskForm('new');
    typeTitle(TYPED_TITLE);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(first.onSubmit).toHaveBeenCalled();
    });
    closeByEscape();
    first.unmount();
    renderTaskForm('new');
    expect(readTitle()).toBe('');
  });

  it('keeps what is typed while the save is on its way, closed before or after the answer', async () => {
    for (const isClosedFirst of [true, false]) {
      const saving = deferred<undefined>();
      const key = `task-typed-${String(isClosedFirst)}`;
      const first = renderTaskForm(key, { ...BLANK, title: 'Server title' });
      first.onSubmit.mockReturnValueOnce(saving.promise);
      typeTitle('Sent');
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(first.onSubmit).toHaveBeenCalled());
      typeTitle('Sent, and more');
      if (isClosedFirst) closeByEscape();
      await act(async () => {
        saving.resolve(undefined);
        await saving.promise;
      });
      if (!isClosedFirst) closeByEscape();
      first.unmount();
      renderTaskForm(key, { ...BLANK, title: 'Sent' });
      expect(readTitle()).toBe('Sent, and more');
      cleanup();
    }
  });

  it('keeps a choice made during the save when the sheet closes by itself', async () => {
    const saving = deferred<undefined>();
    const first = renderTaskForm('task-choice', { ...BLANK, title: 'Server title' });
    first.onSubmit.mockReturnValueOnce(saving.promise);
    typeTitle('Sent');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(first.onSubmit).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'in progress' }));
    first.unmount();
    await act(async () => {
      saving.resolve(undefined);
      await saving.promise;
    });
    renderTaskForm('task-choice');
    expect(screen.getByRole('button', { name: 'in progress' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('belongs to one task: an edited task closed does not fill another one', () => {
    const first = renderTaskForm('task-a', { ...BLANK, title: 'Task A' });
    typeTitle('Task A, changed');
    closeByEscape();
    first.unmount();
    renderTaskForm('task-b', { ...BLANK, title: 'Task B' });
    expect(readTitle()).toBe('Task B');
  });

  it('keeps nothing when the sheet closes untouched', () => {
    const first = renderTaskForm('task-untouched', { ...BLANK, title: 'Server title' });
    closeByEscape();
    first.unmount();
    renderTaskForm('task-untouched', { ...BLANK, title: 'Newer server title' });
    expect(readTitle()).toBe('Newer server title');
  });
});
