// @vitest-environment jsdom
import { QueryClientProvider, useMutation } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { api, outbox } from '../../lib/api.client';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { forgetSessionMember, rememberSessionMember } from '../../lib/session-marker.adapter';
import { FailureSentence } from '../molecules/FailureSentence';
import { Sheet } from '../molecules/Sheet';
import { FailureNotice } from './FailureNotice';

const REFUSED = 'The server refused a change.';

interface RenameFormProps {
  readonly title: string;
  readonly sentence?: string;
}

function RenameForm({ title, sentence }: RenameFormProps): JSX.Element {
  const rename = useMutation({
    mutationFn: (taskId: string) =>
      api.api.tasks[':id'].$put({ param: { id: taskId }, json: { title } }),
  });
  return (
    <>
      <input aria-label={title} type="button" onClick={() => rename.mutate('task-1')} />
      <input aria-label={`${title} 2`} type="button" onClick={() => rename.mutate('task-2')} />
      {rename.error === null || sentence === undefined ? null : (
        <FailureSentence error={rename.error}>{sentence}</FailureSentence>
      )}
    </>
  );
}

function show(screenShown: ReactNode) {
  const client = createIsolatedQueryClient();
  const around = (shown: ReactNode): JSX.Element => (
    <QueryClientProvider client={client}>
      <FailureNotice />
      {shown}
    </QueryClientProvider>
  );
  const view = render(around(screenShown));
  return { replaceBy: (next: ReactNode) => view.rerender(around(next)) };
}

function readUnfolded(): string {
  press('Show');
  return document.querySelector('[data-failure-notice]')?.textContent ?? '';
}

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

// @FollowsBlueprint test-component-render
describe('the refusals of the outbox in the failure notice', () => {
  let stub: FetchStub;
  let status = 400;

  beforeEach(() => {
    status = 400;
    rememberSessionMember('member-1');
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, status)));
  });

  afterEach(async () => {
    cleanup();
    await Promise.all(outbox.read().refused.map(({ key }) => outbox.dismissRefusal(key)));
    forgetSessionMember();
    stub.restore();
  });

  it('names a refused change and shows what was typed, over an open sheet, once', async () => {
    show(
      <Sheet title="Edit" label="Edit" onClose={() => undefined}>
        <RenameForm title="Strings" />
      </Sheet>,
    );
    press('Strings');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(REFUSED);
    expect(alert.textContent).toContain('Tasks');
    expect(alert.closest('[data-failure-notice]')?.classList.contains('z-55')).toBe(true);
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    expect(readUnfolded()).toContain('Strings');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    press('Drop this change');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('keeps the words of a form that closed before the answer', async () => {
    const view = show(<RenameForm title="Strings" sentence="Not saved." />);
    press('Strings');
    view.replaceBy(null);
    await screen.findByRole('alert');
    expect(readUnfolded()).toContain('Strings');
  });

  it('leaves a refusal to the form that says it, with no flash, and tells its words once it closes', async () => {
    const shown: string[] = [];
    const watch = new MutationObserver(() => shown.push(document.body.textContent));
    const view = show(<RenameForm title="Strings" sentence="Not saved." />);
    watch.observe(document.body, { childList: true, subtree: true });
    press('Strings');
    await screen.findByText('Not saved.');
    await waitFor(() => expect(outbox.read().refused).toHaveLength(1));
    await flushTasks();
    watch.disconnect();
    expect(shown.some((text) => text.includes('Not saved.'))).toBe(true);
    expect(shown.filter((text) => text.includes(REFUSED))).toEqual([]);

    view.replaceBy(null);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(REFUSED);
    expect(readUnfolded()).toContain('Strings');
    expect(outbox.read().refused).toHaveLength(1);
  });

  it('drops the sentence once the same change goes through', async () => {
    show(<RenameForm title="Strings" />);
    press('Strings');
    await screen.findByRole('alert');
    status = 200;
    press('Strings');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('says as much whatever was typed, and shows the whole text on demand', async () => {
    const typed = 'A very long text. '.repeat(20).trim();
    show(<RenameForm title={typed} />);
    press(typed);
    expect((await screen.findByRole('alert')).textContent).toBe(`${REFUSED} Tasks`);
    const unfolded = readUnfolded();
    expect(unfolded).toContain(typed);
    expect(unfolded.split(REFUSED)).toHaveLength(2);
    expect(unfolded.split('Tasks')).toHaveLength(2);
  });

  it('folds several refusals into one line until the member asks for them', async () => {
    show(<RenameForm title="Strings" />);
    press('Strings');
    press('Strings 2');
    expect(await screen.findByText('2 changes were not saved.')).toBeTruthy();
    expect(screen.queryByText(REFUSED)).toBeNull();
    press('Show');
    expect(screen.getAllByText(REFUSED)).toHaveLength(2);
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Drop this change' })[0]!);
    });
    await waitFor(() => expect(screen.queryAllByText(REFUSED)).toHaveLength(1));
  });
});
