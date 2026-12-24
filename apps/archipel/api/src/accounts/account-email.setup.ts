import type { AccountEmail } from '@borso/shared/account-handling/account-handling';
import {
  type DeliverAccountEmail,
  describeAccountEmailOutcome,
} from '@borso/shared/account-handling/account-email';
import { deliverToRecorder } from '@borso/shared/account-handling/recorded-account-email';
import { deliverThroughSes } from '@borso/shared/account-handling/ses-account-email';
import {
  addWideEventFields,
  measureOutboundCall,
} from '../helpers/observability/wide-event.adapter';
import { composeAccountEmail } from './account-email.core';
import { readAccountEmailSender } from './accounts.environment';

function chooseDelivery(): DeliverAccountEmail {
  const sender = readAccountEmailSender();
  return sender === null ? deliverToRecorder : deliverThroughSes(sender, measureOutboundCall);
}

// @FollowsBlueprint adapter-chosen-by-the-composition-root
export function sendingAccountEmailFrom(siteOrigin: string) {
  return async (email: AccountEmail): Promise<void> => {
    const outcome = await chooseDelivery()(composeAccountEmail(email, siteOrigin));
    addWideEventFields(describeAccountEmailOutcome(email.kind, outcome));
  };
}
