import type { AccountEmail } from '@borso/shared/account-handling/account-handling';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  composeAccountEmail,
  type DeliverAccountEmail,
  describeAccountEmailOutcome,
} from './account-email.core';
import { readAccountEmailSender } from './accounts.environment';
import { deliverToRecorder } from './recorded-account-email.adapter';
import { deliverThroughSes } from './ses-account-email.adapter';

function chooseDelivery(): DeliverAccountEmail {
  const sender = readAccountEmailSender();
  return sender === null ? deliverToRecorder : deliverThroughSes(sender);
}

// @FollowsBlueprint adapter-chosen-by-the-composition-root
export function sendingAccountEmailFrom(siteOrigin: string) {
  return async (email: AccountEmail): Promise<void> => {
    const outcome = await chooseDelivery()(composeAccountEmail(email, siteOrigin));
    addWideEventFields(describeAccountEmailOutcome(email.kind, outcome));
  };
}
