import type {
  AccountEmailMessage,
  AccountEmailOutcome,
  DeliverAccountEmail,
} from './account-email.core';

export type RecordedOutcome = AccountEmailOutcome['outcome'];

interface Recorder {
  readonly messages: AccountEmailMessage[];
  nextOutcome: RecordedOutcome;
}

const OUTCOME_BY_MODE: Readonly<Record<RecordedOutcome, (count: number) => AccountEmailOutcome>> = {
  sent: (count) => ({ outcome: 'sent', messageId: `recorded-${String(count)}` }),
  refused: () => ({ outcome: 'refused', reason: 'MessageRejected' }),
};

const recorder: Recorder = { messages: [], nextOutcome: 'sent' };

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export const deliverToRecorder: DeliverAccountEmail = async (message) => {
  recorder.messages.push(message);
  return await Promise.resolve(OUTCOME_BY_MODE[recorder.nextOutcome](recorder.messages.length));
};

export function listRecordedAccountEmails(): readonly AccountEmailMessage[] {
  return [...recorder.messages];
}

export function forgetRecordedAccountEmails(): void {
  recorder.messages.length = 0;
  recorder.nextOutcome = 'sent';
}

export function refuseNextAccountEmails(): void {
  recorder.nextOutcome = 'refused';
}
