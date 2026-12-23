/**
 * @vitest-environment node
 */

import { type SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deliverThroughSes,
  type EmailSender,
  type MeasureOutboundCall,
} from './ses-account-email.adapter';

const SENDER = 'Example <compte@example.org>';
const MESSAGE = { to: 'ada@example.org', subject: 'Sujet', text: 'Corps' };

const measured: string[] = [];
const measure: MeasureOutboundCall = async (dependency, call) => {
  measured.push(dependency);
  return await call();
};

class MessageRejected extends Error {
  public override readonly name = 'MessageRejected';
}

function recordingSender(answer: () => Promise<{ MessageId?: string }>) {
  const commands: SendEmailCommand[] = [];
  const sender: EmailSender = {
    send: async (command) => {
      commands.push(command);
      return await answer();
    },
  };
  return { sender, commands };
}

// @FollowsBlueprint test-node-adapter
describe('deliverThroughSes', () => {
  afterEach(() => {
    measured.length = 0;
    vi.restoreAllMocks();
  });

  it('sends through one SES client of its own when none is given', async () => {
    const send = vi
      .spyOn(SESv2Client.prototype, 'send')
      // eslint-disable-next-line @typescript-eslint/no-misused-promises -- send also has a callback overload typed void, and the adapter calls the promise one
      .mockImplementation(() => Promise.resolve({ MessageId: 'default-client' }));
    expect(await deliverThroughSes(SENDER, measure)(MESSAGE)).toEqual({
      outcome: 'sent',
      messageId: 'default-client',
    });
    expect(await deliverThroughSes(SENDER, measure)(MESSAGE)).toEqual({
      outcome: 'sent',
      messageId: 'default-client',
    });
    expect(new Set(send.mock.contexts).size).toBe(1);
  });

  it('sends the message from the sender it is given and answers the SES message id', async () => {
    const { sender, commands } = recordingSender(
      async () => await Promise.resolve({ MessageId: 'm-1' }),
    );
    const outcome = await deliverThroughSes(SENDER, measure, sender)(MESSAGE);
    expect(outcome).toEqual({ outcome: 'sent', messageId: 'm-1' });
    expect(measured).toEqual(['ses']);
    expect(commands[0]?.input).toEqual({
      FromEmailAddress: SENDER,
      Destination: { ToAddresses: ['ada@example.org'] },
      Content: {
        Simple: {
          Subject: { Data: 'Sujet', Charset: 'UTF-8' },
          Body: { Text: { Data: 'Corps', Charset: 'UTF-8' } },
        },
      },
    });
  });

  it('hands SES a sender name outside ASCII encoded, since SES refuses it raw', async () => {
    const { sender, commands } = recordingSender(async () => await Promise.resolve({}));
    await deliverThroughSes('Lépin <compte@example.org>', measure, sender)(MESSAGE);
    expect(commands[0]?.input.FromEmailAddress).toBe('=?UTF-8?B?TMOpcGlu?= <compte@example.org>');
  });

  it('answers unknown as the id when SES gives none', async () => {
    const { sender } = recordingSender(async () => await Promise.resolve({}));
    expect(await deliverThroughSes(SENDER, measure, sender)(MESSAGE)).toEqual({
      outcome: 'sent',
      messageId: 'unknown',
    });
  });

  it('answers a refusal named after the SES error instead of throwing', async () => {
    const { sender } = recordingSender(
      async () => await Promise.reject(new MessageRejected('sandbox')),
    );
    expect(await deliverThroughSes(SENDER, measure, sender)(MESSAGE)).toEqual({
      outcome: 'refused',
      reason: 'MessageRejected',
    });
  });

  it('answers an unnamed refusal for a thrown value that is not an error', async () => {
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- this case is exactly the non-Error value the adapter names unknown
    const { sender } = recordingSender(async () => await Promise.reject('boom'));
    expect(await deliverThroughSes(SENDER, measure, sender)(MESSAGE)).toEqual({
      outcome: 'refused',
      reason: 'unknown',
    });
  });

  it('builds its own SES client when none is given', () => {
    expect(typeof deliverThroughSes(SENDER, measure)).toBe('function');
  });
});
