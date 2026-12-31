import type { AdminErrorMessage, Refusal, SendSubject } from './admin-errors.core';
import {
  buildRefusal,
  joinRefusal,
  type SelectReason,
  selectRefusalsStillToRetry,
  selectSendReason,
} from './send-refusal.core';

export type ReportFailure = (
  failure:
    | AdminErrorMessage
    | null
    | ((shown: AdminErrorMessage | null) => AdminErrorMessage | null),
) => void;

export interface SendOf<Variables> {
  readonly mutateAsync: (variables: Variables) => Promise<unknown>;
}

export interface SendAbout<Variables> {
  readonly send: SendOf<Variables>;
  readonly variables: Variables;
  readonly about: SendSubject;
  readonly selectReason?: SelectReason;
  readonly onSent?: (answer: unknown) => void;
  readonly onRefused?: (refusal: Refusal, error: unknown) => void;
}

/**
 * @Blueprint utils-named-send
 * @BlueprintName Named Send
 * @BlueprintUsage Use for every write a screen can send for several rows, so its refusal says which row it is about.
 * @BlueprintDescription Takes the mutation, its variables and its subject, and is the one place that turns a refusal into a message. The subject is a required field, so a send without one does not compile. It holds the name the screen says and the fact the send writes, because two rows can share a name and one runner has several facts. A new send takes off the refusal of its own fact and every final one. A refusal that asks to try again stays until its fact is sent again.
 */
export function sendAbout<Variables>(
  reportFailure: ReportFailure,
  {
    send,
    variables,
    about,
    selectReason = selectSendReason,
    onSent,
    onRefused,
  }: SendAbout<Variables>,
): void {
  reportFailure((shown) => selectRefusalsStillToRetry(shown, about.fact));
  void send.mutateAsync(variables).then(onSent, (error: unknown) => {
    const refusal = buildRefusal(error, about, selectReason);
    reportFailure((shown) => joinRefusal(shown, refusal));
    onRefused?.(refusal, error);
  });
}
