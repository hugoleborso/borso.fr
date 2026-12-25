// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { deferred, flushTasks } from '../../lib/queries/queries.test-utils';
import type { ListedTake } from '../../lib/queries/takes.queries';
import { stubLayout } from '../molecules/layout.test-utils';
import { TakeSheet } from './TakeSheet';

const IDLE_MUTATION = { mutate: vi.fn(), mutateAsync: vi.fn(), isError: false };
const takes = vi.hoisted(() => ({
  useTakePlaybackUrl: vi.fn(),
  useTakeComments: vi.fn(),
  useCreateTakeComment: vi.fn(),
  useDeleteTake: vi.fn(),
  useDeleteTakeComment: vi.fn(),
}));

vi.mock('../../lib/queries/takes.queries', () => takes);

const TAKE: ListedTake = {
  id: 'take-1',
  songId: 'song-1',
  sessionId: null,
  memberId: 'member-1',
  authorName: 'Hugo',
  objectKey: 'take/song-1/take-1.webm',
  contentType: 'audio/webm',
  durationSeconds: 200,
  recordedAt: '2026-10-24T18:00:00.000Z',
  createdAt: '2026-10-24T18:00:00.000Z',
  commentCount: 2,
};

function comment(id: string, atSeconds: number | null, body: string): Record<string, unknown> {
  return {
    id,
    takeId: TAKE.id,
    memberId: 'member-2',
    authorName: 'Léa',
    body,
    atSeconds,
    createdAt: '2026-10-24T18:05:00.000Z',
  };
}

function renderSheet(comments: readonly Record<string, unknown>[]): void {
  takes.useTakePlaybackUrl.mockReturnValue({ data: { getUrl: 'blob:take' }, isError: false });
  takes.useTakeComments.mockReturnValue({ data: { comments } });
  takes.useCreateTakeComment.mockReturnValue(IDLE_MUTATION);
  takes.useDeleteTake.mockReturnValue(IDLE_MUTATION);
  takes.useDeleteTakeComment.mockReturnValue(IDLE_MUTATION);
  render(<TakeSheet take={TAKE} songTitle="Get Lucky" onClose={vi.fn()} />);
}

function readReach(markButton: HTMLElement): { left: string; width: string } {
  const reach = markButton.parentElement;
  return { left: reach?.style.left ?? '', width: reach?.style.width ?? '' };
}

const TOUCH_TARGET_CLASSES = ['min-h-11', 'min-w-11'];
const SQUARE_TOUCH_TARGET_CLASS = 'size-11';

function hasTouchTargetClasses(control: HTMLElement): boolean {
  return (
    control.classList.contains(SQUARE_TOUCH_TARGET_CLASS) ||
    TOUCH_TARGET_CLASSES.every((targetClass) => control.classList.contains(targetClass))
  );
}

// @FollowsBlueprint test-component-render
describe('TakeSheet', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('gives each timeline mark a 44 px square to tap while the mark itself stays 12 by 24 px', () => {
    renderSheet([comment('bass', 20, 'the bass comes in late')]);

    const markButton = screen.getByRole('button', { name: 'Go to 0:20' });
    expect(markButton.classList.contains('h-11')).toBe(true);
    expect(markButton.classList.contains('w-11')).toBe(true);
    expect(markButton.parentElement?.classList.contains('overflow-hidden')).toBe(true);

    const track = screen.getByRole('group', { name: 'Comments on the timeline' });
    const [visibleMark] = track.querySelectorAll('[aria-hidden="true"] span');
    expect(visibleMark?.classList.contains('w-3')).toBe(true);
    expect(visibleMark?.classList.contains('h-6')).toBe(true);
    expect(track.classList.contains('h-11')).toBe(true);
  });

  it('splits the track halfway between two close marks, so a tap reaches the nearer one only', () => {
    renderSheet([comment('first', 20, 'drums rush'), comment('second', 22, 'bass late')]);

    const first = readReach(screen.getByRole('button', { name: 'Go to 0:20' }));
    const second = readReach(screen.getByRole('button', { name: 'Go to 0:22' }));
    expect(first).toEqual({ left: '-100%', width: '110.5%' });
    expect(second).toEqual({ left: '10.5%', width: '189.5%' });
  });

  it('jumps to the moment of a tapped mark and offers to pin the next comment there', async () => {
    const user = userEvent.setup();
    renderSheet([comment('bass', 12, 'the bass comes in late')]);

    await user.click(screen.getByRole('button', { name: 'Go to 0:12' }));

    const momentToggle = screen.getByRole('checkbox', { name: 'At 0:12' });
    expect(momentToggle).toHaveProperty('checked', true);
  });

  it('keeps what is typed while a comment leaves, and sends it as a comment of its own', async () => {
    renderSheet([]);
    const answers = [deferred<undefined>(), deferred<undefined>()];
    const sent: { readonly id: string; readonly body: string }[] = [];
    const send = vi.fn((next: (typeof sent)[number]) => {
      sent.push(next);
      return answers[sent.length - 1]?.promise;
    });
    takes.useCreateTakeComment.mockReturnValue({ ...IDLE_MUTATION, mutateAsync: send });
    cleanup();
    render(<TakeSheet take={TAKE} songTitle="Get Lucky" onClose={vi.fn()} />);
    const field = screen.getByRole('textbox');
    fireEvent.input(field, { target: { value: 'Late' } });
    fireEvent.submit(field);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    fireEvent.input(field, { target: { value: 'Late, bar 3' } });
    await act(async () => {
      answers[0]?.resolve(undefined);
      await flushTasks();
    });
    expect(field).toHaveProperty('value', 'Late, bar 3');
    fireEvent.submit(field);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(sent.map(({ body }) => body)).toEqual(['Late', 'Late, bar 3']);
    expect(sent[1]?.id).not.toBe(sent[0]?.id);
  });

  it('gives every other control of the player and its thread at least 44 by 44 px', () => {
    renderSheet([comment('bass', 12, 'the bass comes in late')]);

    const controls = [
      screen.getByRole('button', { name: 'Close' }),
      screen.getByRole('button', { name: 'Delete comment' }),
      screen.getByRole('button', { name: 'Delete take' }),
      screen.getByRole('button', { name: '0:12' }),
    ];
    for (const control of controls) {
      expect(hasTouchTargetClasses(control)).toBe(true);
    }
  });

  it('scrolls the comments alone, with the player above them and the form below', () => {
    renderSheet([comment('bass', 12, 'the bass comes in late')]);

    const body = document.querySelector('[data-sheet-body]');
    expect(body?.contains(screen.getByText('the bass comes in late'))).toBe(true);
    expect(body?.contains(screen.getByRole('group', { name: 'Comments on the timeline' }))).toBe(
      false,
    );
    expect(body?.contains(screen.getByRole('textbox'))).toBe(false);
    expect(screen.getByRole('heading', { name: 'Get Lucky' })).toBeTruthy();
  });

  it('keeps a long comment on two lines among the others, and opens it whole', () => {
    const restoreLayout = stubLayout({ clientHeight: 40, scrollHeight: 3000 });
    renderSheet([comment('bass', 12, 'the bass comes in late')]);
    expect(screen.getByText('the bass comes in late').classList.contains('line-clamp-2')).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: /^Read it all/ }));
    expect(document.querySelector('[data-text-viewer]')?.textContent).toBe(
      'the bass comes in late',
    );
    restoreLayout();
  });

  it('scrolls a long comment inside its capped field, so no line of it is out of reach', () => {
    renderSheet([]);

    const field = screen.getByRole('textbox');
    expect(field.classList.contains('max-h-24')).toBe(true);
    expect(field.classList.contains('overflow-y-auto')).toBe(true);
  });

  it('asks before deleting the take', async () => {
    const user = userEvent.setup();
    renderSheet([]);

    await user.click(screen.getByRole('button', { name: 'Delete take' }));

    expect(IDLE_MUTATION.mutate).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });
});
