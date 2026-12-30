import type { RowSend } from '../../lib/row-send.types';
import { type AdminErrorMessage } from './admin-errors.core';
import {
  buildRefusal,
  joinRefusals,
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

export interface SendAbout<Variables> {
  readonly send: RowSend<Variables>;
  readonly variables: Variables;
  readonly about: string;
  readonly selectReason?: SelectReason;
  readonly onSent?: (answer: unknown) => void;
  readonly onRefused?: (refusal: AdminErrorMessage, error: unknown) => void;
}

/**
 * @Blueprint utils-named-send
 * @BlueprintName Named Send
 * @BlueprintUsage Use for every write a screen can send for several rows, so its refusal says which row it is about.
 * @BlueprintDescription Takes the `RowSend`, its variables and the name of its subject, and is the one place that turns a refusal into a message. The name is a required field, so a send without its subject does not compile. A new send clears the refusal on screen. A refusal that arrives beside another one joins it through `joinRefusals`, so neither hides whom the other is about.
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
  reportFailure((shown) => selectRefusalsStillToRetry(shown, about));
  void send.mutateAsync(variables).then(onSent, (error: unknown) => {
    const refusal = buildRefusal(error, about, selectReason);
    reportFailure((shown) => joinRefusals(shown, refusal));
    onRefused?.(refusal, error);
  });
}
