import {
  type DeliverAccountEmail,
  describeAccountEmailOutcome,
} from '@borso/shared/account-handling/account-email';
import type { SendAccountEmail } from '@borso/shared/account-handling/account-handling';
import { deliverToRecorder } from '@borso/shared/account-handling/recorded-account-email';
import { deliverThroughSes } from '@borso/shared/account-handling/ses-account-email';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import {
  addWideEventFields,
  measureOutboundCall,
} from '../helpers/observability/wide-event.adapter';
import { composeAccountEmail, composeAccountEmailSender } from './account-email.core';
import { readAccountEmailAddress } from './auth.environment';

const ACCOUNT_EMAIL_REFUSED = 'AccountEmailRefused';

function chooseDelivery(): DeliverAccountEmail {
  const address = readAccountEmailAddress();
  return address === undefined
    ? deliverToRecorder
    : deliverThroughSes(composeAccountEmailSender(address), measureOutboundCall);
}

// @FollowsBlueprint adapter-chosen-by-the-composition-root
export function sendingAccountEmailFrom(siteOrigin: string): SendAccountEmail {
  return async (email) => {
    const outcome = await chooseDelivery()(composeAccountEmail(email, siteOrigin));
    addWideEventFields(describeAccountEmailOutcome(email.kind, outcome));
    if (outcome.outcome === 'sent') return;
    reportTaggedFailure({
      name: ACCOUNT_EMAIL_REFUSED,
      tags: { account_email: email.kind, refusal: outcome.reason },
    });
  };
}
