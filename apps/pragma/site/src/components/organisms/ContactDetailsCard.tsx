/** @Feature auth */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { followAnswer, whenAnsweredOrKept } from '../../lib/outbox-saving.setup';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useSaveContactDetails, useSignedInMember } from '../../lib/queries/me.queries';
import { Card } from '../atoms/Card';
import { ReadStatus } from '../molecules/ReadStatus';
import { ContactDetailsForm } from './ContactDetailsForm';

// @FollowsBlueprint organism-query-owning
export function ContactDetailsCard(): JSX.Element {
  const { t } = useTranslation();
  const member = useSignedInMember();
  const saveContactDetails = useSaveContactDetails();
  const [contactMessage, setContactMessage] = useState<string | null>(null);
  return (
    <Card className="p-4 sm:p-6">
      <h3 className="text-body text-ink m-0 mb-3">{t('account.contactDetails')}</h3>
      <ReadStatus outcome={selectReadOutcome([member])}>
        <ContactDetailsForm
          initial={{ phone: member.data?.phone ?? '', email: member.data?.email ?? '' }}
          message={contactMessage}
          onSubmit={async (values) => {
            setContactMessage(null);
            const saving = saveContactDetails.mutateAsync({
              phone: values.phone.length === 0 ? null : values.phone,
              email: values.email.length === 0 ? null : values.email,
            });
            followAnswer(saving, {
              onKept: () => setContactMessage(t('common.keptOnPhone')),
              onAnswered: () => setContactMessage(t('account.contactDetailsSaved')),
              onRefused: () => setContactMessage(null),
            });
            await whenAnsweredOrKept(saving);
          }}
        />
      </ReadStatus>
    </Card>
  );
}
