import { beforeEach, describe, expect, it } from 'vitest';
import {
  deliverToRecorder,
  forgetRecordedAccountEmails,
  listRecordedAccountEmails,
  refuseNextAccountEmails,
} from './recorded-account-email.adapter';

const MESSAGE = { to: 'ada@example.org', subject: 'Sujet', text: 'Corps' };

// @FollowsBlueprint test-node-adapter
describe('the recorded account e-mail', () => {
  beforeEach(() => {
    forgetRecordedAccountEmails();
  });

  it('keeps every message it is given and answers it as sent', async () => {
    expect(await deliverToRecorder(MESSAGE)).toEqual({ outcome: 'sent', messageId: 'recorded-1' });
    expect(listRecordedAccountEmails()).toEqual([MESSAGE]);
  });

  it('answers a refusal once told to, as SES does in its sandbox', async () => {
    refuseNextAccountEmails();
    expect(await deliverToRecorder(MESSAGE)).toEqual({
      outcome: 'refused',
      reason: 'MessageRejected',
    });
  });

  it('forgets its messages and its refusal', async () => {
    refuseNextAccountEmails();
    await deliverToRecorder(MESSAGE);
    forgetRecordedAccountEmails();
    expect(listRecordedAccountEmails()).toEqual([]);
    expect((await deliverToRecorder(MESSAGE)).outcome).toBe('sent');
  });
});
