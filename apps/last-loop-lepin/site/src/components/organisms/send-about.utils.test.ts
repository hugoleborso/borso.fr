import { describe, expect, it, vi } from 'vitest';
import type { AdminErrorMessage } from './admin-errors.core';
import { type ReportFailure, sendAbout } from './send-about.utils';

function openScreen() {
  const screen: { failure: AdminErrorMessage | null } = { failure: null };
  const report: ReportFailure = (change) => {
    screen.failure = typeof change === 'function' ? change(screen.failure) : change;
  };
  return { screen, report };
}

const refuse = (error: Error) => ({ mutateAsync: async () => await Promise.reject(error) });
const selectReason = () => 'follow.failed' as const;
const OFFLINE = new TypeError('Failed to fetch');

// @FollowsBlueprint test-pure-unit
describe('sendAbout', () => {
  it('sends the variables, clears the failure on screen and hands over the answer', async () => {
    const { screen, report } = openScreen();
    sendAbout(report, { send: refuse(OFFLINE), variables: null, about: 'Alice' });
    await vi.waitFor(() => expect(screen.failure?.about).toEqual(['Alice']));

    const mutateAsync = vi.fn(async () => await Promise.resolve('saved'));
    const [onSent, onRefused] = [vi.fn(), vi.fn()];
    const variables = { runnerSlug: 'bruno' };
    sendAbout(report, { send: { mutateAsync }, variables, about: 'Bruno', onSent, onRefused });

    expect(screen.failure).toBeNull();
    expect(mutateAsync).toHaveBeenCalledWith(variables);
    await vi.waitFor(() => expect(onSent).toHaveBeenCalledWith('saved'));
    expect(onRefused).not.toHaveBeenCalled();
    expect(screen.failure).toBeNull();
  });

  it('names the subject of each refused send, and hands over its refusal', async () => {
    const { screen, report } = openScreen();
    const onRefused = vi.fn();
    const send = refuse(OFFLINE);
    sendAbout(report, { send, variables: null, about: 'Alice', onRefused });
    sendAbout(report, { send, variables: null, about: 'Bruno' });

    await vi.waitFor(() => expect(screen.failure?.about).toEqual(['Alice', 'Bruno']));
    expect(screen.failure?.key).toBe('self-punch.no-connection');
    expect(onRefused.mock.calls).toEqual([
      [expect.objectContaining({ about: ['Alice'] }), OFFLINE],
    ]);
  });

  it('gives the reason its screen asks for', async () => {
    const { screen, report } = openScreen();
    sendAbout(report, { send: refuse(OFFLINE), variables: null, about: 'Alice', selectReason });
    await vi.waitFor(() => expect(screen.failure?.key).toBe('follow.failed'));
  });
});
