// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { TasksPage } from './TasksPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { whenBandStarted } from '../../lib/band/band-start.test-utils';

const MEMBER = { id: 'member-1', firstName: 'Ada', color: '#c0392b' };
const OTHER_MEMBER = { id: 'member-2', firstName: 'Bo', color: '#2d5fa0' };
const EXISTING_TASK = {
  id: 'task-1',
  title: 'Book the rehearsal room',
  notes: 'Ask for the big room',
  status: 'doing',
  assigneeId: MEMBER.id,
  songId: null,
  dueDate: null,
};
const OTHER_TASK = {
  ...EXISTING_TASK,
  id: 'task-2',
  title: 'Print the setlists',
  notes: '',
  assigneeId: OTHER_MEMBER.id,
};
const SECOND_OTHER_TASK = { ...OTHER_TASK, id: 'task-7', title: 'Tune the drums' };
const DONE_OTHER_TASK = { ...OTHER_TASK, id: 'task-8', title: 'Pay the room', status: 'done' };
const UNASSIGNED_TASK = { ...EXISTING_TASK, id: 'task-9', title: 'Find a van', assigneeId: null };
const SIGNED_IN = {
  memberId: MEMBER.id,
  firstName: MEMBER.firstName,
  color: MEMBER.color,
  username: 'ada',
  phone: null,
  email: null,
  calendarFeeds: [],
};

async function renderTasksPage(initialEntry = '/tasks'): Promise<void> {
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={[initialEntry]}>
        <TasksPage />
      </MemoryRouter>
    </BandProvider>,
  );
  await whenBandStarted();
}

function answerBandApi(request: Request): Response {
  if (request.url.includes('/api/tasks') && request.method === 'POST') {
    return jsonResponse({ task: { ...EXISTING_TASK, id: 'task-3', title: 'Buy strings' } }, 201);
  }
  if (request.url.includes('/api/tasks'))
    return jsonResponse({
      tasks: [EXISTING_TASK, OTHER_TASK, SECOND_OTHER_TASK, DONE_OTHER_TASK, UNASSIGNED_TASK],
    });
  if (request.url.includes('/api/members'))
    return jsonResponse({ members: [MEMBER, OTHER_MEMBER] });
  if (request.url.includes('/api/songs')) return jsonResponse({ songs: [] });
  if (request.url.includes('/api/me')) return jsonResponse(SIGNED_IN);
  return new Response(null, { status: 404 });
}

// @FollowsBlueprint test-component-render
describe('the tasks page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerBandApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('opens on the signed-in member tasks only', async () => {
    await renderTasksPage();
    const myTasks = await screen.findByRole('list', { name: 'My tasks' });
    await within(myTasks).findByText(EXISTING_TASK.title);
    expect(within(myTasks).queryByText(OTHER_TASK.title)).toBe(null);
  });

  it('counts no task of anyone on Everyone when the tasks alone could not be read', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.url.includes('/api/tasks')
          ? new Response(null, { status: 503 })
          : answerBandApi(request),
      ),
    );
    await renderTasksPage('/tasks?view=everyone');
    await screen.findByRole('alert');
    await waitFor(() => expect(screen.queryAllByText('0')).toHaveLength(0));
    expect(document.body.textContent).not.toContain(OTHER_MEMBER.firstName);
  });

  it('shows one member at a time on Everyone, picked from the pinned row', async () => {
    await renderTasksPage('/tasks?view=everyone');
    const header = screen.getByRole('heading', { level: 1, name: 'Tasks' }).closest('header');
    fireEvent.click(await within(header ?? document.body).findByRole('radio', { name: /^Bo/ }));
    expect(await screen.findByText(OTHER_TASK.title)).toBeTruthy();
    expect(screen.queryByText(EXISTING_TASK.title)).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /^Ada/ }));
    expect(screen.getByText(EXISTING_TASK.title)).toBeTruthy();
    expect(screen.queryByText(OTHER_TASK.title)).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /^Unclaimed/ }));
    expect(screen.getByText(UNASSIGNED_TASK.title)).toBeTruthy();
  });

  it('writes on each avatar how many tasks its member still has open', async () => {
    await renderTasksPage('/tasks?view=everyone');
    expect(await screen.findByRole('radio', { name: 'Bo 2' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Ada 1' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Unclaimed 1' })).toBeTruthy();
  });

  it('switches to Everyone from the section tab', async () => {
    await renderTasksPage();
    await screen.findByText(EXISTING_TASK.title);
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Everyone' }));
    expect(await screen.findByRole('radio', { name: /^Bo/ })).toBeTruthy();
  });

  it('carries New task as its one primary action and no quick add field', async () => {
    await renderTasksPage();
    await screen.findByText(EXISTING_TASK.title);
    const primaries = document.querySelectorAll('[data-variant="primary"]');
    expect([...primaries].map((element) => element.textContent)).toEqual(['New task']);
    expect(screen.queryByPlaceholderText('New task')).toBe(null);
  });

  it('opens the full form in a sheet from the New task button, with the title field focused', async () => {
    await renderTasksPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New task' }));
    const sheet = screen.getByRole('dialog', { name: 'New task' });
    const titleField = within(sheet).getByLabelText('Title');
    expect(document.activeElement).toBe(titleField);
    expect(titleField).toHaveProperty('value', '');
    expect(within(sheet).getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('opens the same sheet filled with the values of a tapped task', async () => {
    await renderTasksPage();
    fireEvent.click(await screen.findByRole('button', { name: EXISTING_TASK.title }));
    const sheet = screen.getByRole('dialog', { name: 'Edit task' });
    expect(within(sheet).getByLabelText('Title')).toHaveProperty('value', EXISTING_TASK.title);
    expect(within(sheet).getByLabelText('Notes')).toHaveProperty('value', EXISTING_TASK.notes);
  });

  it('saves a new task from the sheet', async () => {
    await renderTasksPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New task' }));
    const sheet = screen.getByRole('dialog', { name: 'New task' });
    fireEvent.change(within(sheet).getByLabelText('Title'), { target: { value: 'Buy strings' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(stub?.calls.some((call) => call.method === 'POST')).toBe(true);
    });
  });

  it('pins the My tasks / Everyone tabs in a header that links back to Band', async () => {
    await renderTasksPage();
    await screen.findByRole('list', { name: 'My tasks' });
    const header = screen.getByRole('heading', { level: 1, name: 'Tasks' }).closest('header');
    expect(header?.classList.contains('pinned')).toBe(true);
    expect(header?.querySelector('[role=tablist]')).not.toBeNull();
    expect(
      within(header ?? document.body)
        .getByRole('link', { name: 'Band' })
        .getAttribute('href'),
    ).toBe('/band');
  });

  it('says a refused save once, over its open sheet, until the member closes it', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'PUT' ? jsonResponse({ error: 'refused' }, 404) : answerBandApi(request),
      ),
    );
    await renderTasksPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Book the rehearsal room' }));
    const sheet = screen.getByRole('dialog', { name: 'Edit task' });
    fireEvent.change(within(sheet).getByLabelText('Title'), { target: { value: 'Book it' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('The server refused a change.')).toBeTruthy();
    expect(screen.getAllByText('The server refused a change.')).toHaveLength(1);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.getByText('The server refused a change.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drop this change' }));
    await waitFor(() => expect(screen.queryByText('The server refused a change.')).toBeNull());
  });

  it('says in a sentence that the latest data could not be loaded when the server refuses the read', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    await renderTasksPage();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The latest data could not be loaded. Check the connection.',
    );
  });
});
