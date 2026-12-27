/** @Feature auth */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { followAnswer, whenAnsweredOrKept } from '../../lib/saving-follow-up.setup';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useSaveContactDetails, useSignedInMember } from '../../lib/queries/me.queries';
import { selectTypedFields } from '../../lib/form-values.utils';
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
    <Card className="p-4 low-phone:py-2 sm:p-6">
      <h3 className="sr-only">{t('account.contactDetails')}</h3>
      <ReadStatus outcome={selectReadOutcome([member])}>
        <ContactDetailsForm
          stored={{ phone: member.data?.phone ?? null, email: member.data?.email ?? null }}
          message={contactMessage}
          onSubmit={async (contact, seen, onRefused) => {
            setContactMessage(null);
            const saving = saveContactDetails.mutateAsync({
              ...selectTypedFields(contact, seen),
              seen,
            });
            followAnswer(saving, {
              onKept: () => setContactMessage(t('common.keptOnPhone')),
              onAnswered: () => setContactMessage(t('account.contactDetailsSaved')),
              onRefused: () => {
                setContactMessage(null);
                onRefused();
              },
            });
            await whenAnsweredOrKept(saving);
          }}
        />
      </ReadStatus>
    </Card>
  );
}
