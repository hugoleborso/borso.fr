/**
 * @DependsOnExternal aws-ses
 */

import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import type {
  AccountEmailMessage,
  AccountEmailOutcome,
  DeliverAccountEmail,
} from './account-email.core';
import { measureOutboundCall } from '../helpers/observability/wide-event.adapter';

const CHARSET = 'UTF-8';
const EMAIL_DEPENDENCY = 'ses';
const UNNAMED_FAILURE = 'unknown';

export interface EmailSender {
  send(command: SendEmailCommand): Promise<{ readonly MessageId?: string | undefined }>;
}

let sharedClient: SESv2Client | null = null;

function getClient(): SESv2Client {
  sharedClient ??= new SESv2Client({});
  return sharedClient;
}

function buildCommand(sender: string, message: AccountEmailMessage): SendEmailCommand {
  return new SendEmailCommand({
    FromEmailAddress: sender,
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
