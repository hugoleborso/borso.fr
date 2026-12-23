import type { KeptChange } from './outbox.core';

const LONGEST_ANSWER_WAIT_MS = 30_000;

export type OutboxAttempt =
  | { readonly kind: 'answered'; readonly response: Response }
  | { readonly kind: 'dropped'; readonly error: unknown }
  | { readonly kind: 'session-ended' };

export interface AttemptSettings {
  readonly send: (change: KeptChange) => Promise<OutboxAttempt>;
  readonly wait: (milliseconds: number) => Promise<void>;
}

// @FollowsBlueprint utils-pure-module
export async function sendWithinDeadline(
  { send, wait }: AttemptSettings,
  change: KeptChange,
): Promise<OutboxAttempt> {
  const noAnswer = wait(LONGEST_ANSWER_WAIT_MS).then((): OutboxAttempt => ({
    kind: 'dropped',
    error: new Error('no-answer'),
  }));
  return await Promise.race([send(change), noAnswer]);
}

export async function readAnswer(response: Response): Promise<unknown> {
  const answer: unknown = await response
    .clone()
    .json()
    .catch(() => null);
  return answer;
}
