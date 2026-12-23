import { AsyncLocalStorage } from 'node:async_hooks';
import type { AccountEmail } from '@borso/shared/account-handling/account-handling';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  type AccountEmailOutcome,
  composeAccountEmail,
  type DeliverAccountEmail,
  describeAccountEmailOutcome,
} from './account-email.core';
import { readAccountEmailSender } from './accounts.environment';
import { deliverToRecorder } from './recorded-account-email.adapter';
import { deliverThroughSes } from './ses-account-email.adapter';

interface OutcomeHolder {
  outcome: AccountEmailOutcome | null;
}

const openHolders = new AsyncLocalStorage<OutcomeHolder>();

function chooseDelivery(): DeliverAccountEmail {
  const sender = readAccountEmailSender();
  return sender === null ? deliverToRecorder : deliverThroughSes(sender);
}

// @FollowsBlueprint adapter-chosen-by-the-composition-root
export function sendingAccountEmailFrom(siteOrigin: string) {
  return async (email: AccountEmail): Promise<void> => {
    const outcome = await chooseDelivery()(composeAccountEmail(email, siteOrigin));
    addWideEventFields(describeAccountEmailOutcome(email.kind, outcome));
    const holder = openHolders.getStore();
    if (holder !== undefined) holder.outcome = outcome;
  };
}

export type EmailDelivery = 'sent' | 'refused' | 'none';

export interface WithEmailDelivery<Answer> {
  readonly answer: Answer;
  readonly emailDelivery: EmailDelivery;
}

export async function watchingAccountEmail<Answer>(
  work: () => Promise<Answer>,
): Promise<WithEmailDelivery<Answer>> {
  const holder: OutcomeHolder = { outcome: null };
  const answer = await openHolders.run(holder, work);
  return { answer, emailDelivery: holder.outcome?.outcome ?? 'none' };
}
