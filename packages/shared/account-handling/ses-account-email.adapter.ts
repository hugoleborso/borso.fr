/**
 * @DependsOnExternal aws-ses
 */

import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import {
  type AccountEmailMessage,
  type AccountEmailOutcome,
  type DeliverAccountEmail,
  encodeSenderName,
} from './account-email.core';

const CHARSET = 'UTF-8';
const EMAIL_DEPENDENCY = 'ses';
const UNNAMED_FAILURE = 'unknown';

export interface EmailSender {
  send(command: SendEmailCommand): Promise<{ readonly MessageId?: string | undefined }>;
}

export type MeasureOutboundCall = <Answer>(
  dependency: string,
  call: () => Promise<Answer>,
) => Promise<Answer>;

const shared: { client: SESv2Client | null } = { client: null };

function getClient(): SESv2Client {
  shared.client ??= new SESv2Client({});
  return shared.client;
}

function buildCommand(sender: string, message: AccountEmailMessage): SendEmailCommand {
  return new SendEmailCommand({
    FromEmailAddress: encodeSenderName(sender),
    Destination: { ToAddresses: [message.to] },
    Content: {
      Simple: {
        Subject: { Data: message.subject, Charset: CHARSET },
        Body: { Text: { Data: message.text, Charset: CHARSET } },
      },
    },
  });
}

function nameFailure(error: unknown): string {
  return error instanceof Error ? error.name : UNNAMED_FAILURE;
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function deliverThroughSes(
  sender: string,
  measureOutboundCall: MeasureOutboundCall,
  client: EmailSender = getClient(),
): DeliverAccountEmail {
  return async (message): Promise<AccountEmailOutcome> => {
    try {
      const answer = await measureOutboundCall(
        EMAIL_DEPENDENCY,
        async () => await client.send(buildCommand(sender, message)),
      );
      return { outcome: 'sent', messageId: answer.MessageId ?? UNNAMED_FAILURE };
    } catch (error) {
      return { outcome: 'refused', reason: nameFailure(error) };
    }
  };
}
