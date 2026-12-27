// @vitest-environment jsdom
import type { Action } from '@domain/action.types';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REFUSAL_SHOWN_MILLISECONDS } from './log-order.core';
import type { PlayOutcome } from './queries/game.queries';
import { type PlaySender, useRefusedSend } from './refused-send.hook';
import { playTableSounds } from './table-sound.adapter';

vi.mock('./table-sound.adapter', () => ({ playTableSounds: vi.fn() }));

type Play = PlaySender;

const onRefused = vi.fn();

const BUILD: Action = { type: 'place-road', edge: 12 };

interface Sent {
  readonly action: Action;
  readonly revisionSeen: number;
}

function fakePlay(answer: Omit<PlayOutcome, 'action'>, sent: Sent[] = []): Play {
  const mutate = (
    variables: Sent,
    options: { readonly onSuccess: (outcome: PlayOutcome) => void },
  ) => {
    sent.push(variables);
    options.onSuccess({ ...answer, action: variables.action });
  };
  return { mutate };
}

function RefusalProbe({
  play,
  revision,
  onDone,
  onSend = () => undefined,
}: {
  readonly play: Play;
  readonly revision: number;
  readonly onDone?: () => void;
  readonly onSend?: () => void;
}) {
  const { refusals, live, send } = useRefusedSend(play, 0, revision, { onSend, onRefused });
  return (
    <div>
      <p data-testid="refusals">
        {refusals.map((note) => `${note.id}@${note.revision}`).join(',')}
      </p>
      <p data-testid="live">{live === null ? 'none' : `${live.refusal}@${live.revision}`}</p>
      <button type="button" onClick={() => send(BUILD, onDone)}>
        send
      </button>
    </div>
  );
}

function readText(testId: string): string | null {
  return screen.getByTestId(testId).textContent;
}

// @FollowsBlueprint test-hook-probe
describe('useRefusedSend', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(playTableSounds).mockClear();
    onRefused.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows a refusal live, then clears it once its time runs out, and keeps it in the list', () => {
    const play = fakePlay({ refusal: 'spot-taken', revision: 8 });
    render(<RefusalProbe play={play} revision={8} />);
    act(() => {
      screen.getByText('send').click();
    });
    expect(readText('live')).toBe('spot-taken@8');
    expect(vi.mocked(playTableSounds).mock.calls).toStrictEqual([[['refused']]]);
    expect(onRefused).toHaveBeenCalledOnce();
    act(() => {
      vi.advanceTimersByTime(REFUSAL_SHOWN_MILLISECONDS - 1);
    });
    expect(readText('live')).toBe('spot-taken@8');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(readText('live')).toBe('none');
    expect(readText('refusals')).toBe('1@8');
  });

  it('clears a refusal at the next event of the game', () => {
    const play = fakePlay({ refusal: 'spot-taken', revision: 8 });
    const { rerender } = render(<RefusalProbe play={play} revision={8} />);
    act(() => {
      screen.getByText('send').click();
    });
    rerender(<RefusalProbe play={play} revision={9} />);
    expect(readText('live')).toBe('none');
  });

  it('keeps a second refusal live after the first one has timed out', () => {
    const play = fakePlay({ refusal: 'spot-taken', revision: 8 });
    render(<RefusalProbe play={play} revision={8} />);
    act(() => {
      screen.getByText('send').click();
    });
    act(() => {
      vi.advanceTimersByTime(REFUSAL_SHOWN_MILLISECONDS - 1);
      screen.getByText('send').click();
    });
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(readText('refusals')).toBe('2@8,1@8');
    expect(readText('live')).toBe('spot-taken@8');
  });

  it('leaves no timer behind when the table leaves the screen', () => {
    const play = fakePlay({ refusal: 'spot-taken', revision: 8 });
    const { unmount } = render(<RefusalProbe play={play} revision={8} />);
    act(() => {
      screen.getByText('send').click();
    });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('records nothing for an applied action', () => {
    const play = fakePlay({ refusal: null, revision: 9 });
    render(<RefusalProbe play={play} revision={8} />);
    act(() => {
      screen.getByText('send').click();
    });
    expect(readText('refusals')).toBe('');
    expect(readText('live')).toBe('none');
    expect(vi.mocked(playTableSounds)).not.toHaveBeenCalled();
    expect(onRefused).not.toHaveBeenCalled();
  });

  it('announces each send before it leaves, so the failure of the one before goes away', () => {
    const steps: string[] = [];
    const play: Play = { mutate: () => steps.push('sent') };
    render(<RefusalProbe play={play} revision={8} onSend={() => steps.push('announced')} />);
    act(() => {
      screen.getByText('send').click();
    });
    expect(steps).toEqual(['announced', 'sent']);
  });

  it('sends the action with the revision on screen, and calls back once it is applied', () => {
    const sent: Sent[] = [];
    const onDone = vi.fn();
    render(
      <RefusalProbe
        play={fakePlay({ refusal: null, revision: 9 }, sent)}
        revision={8}
        onDone={onDone}
      />,
    );
    act(() => {
      screen.getByText('send').click();
    });
    expect(sent).toEqual([{ action: BUILD, revisionSeen: 8 }]);
    expect(onDone).toHaveBeenCalledOnce();
  });
});
