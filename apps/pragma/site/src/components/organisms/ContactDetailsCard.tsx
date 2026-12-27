/** @Feature auth */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { followAnswer, whenAnsweredOrKept } from '../../lib/saving-follow-up.setup';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useSaveContactDetails, useSignedInMember } from '../../lib/queries/me.queries';
import { selectTypedFields } from '../../lib/form-values.utils';
import { Card } from '../atoms/Card';
import { ReadStatus } from '../molecules/ReadStatus';
import { ContactDetailsForm, type ContactDetailsValues } from './ContactDetailsForm';

function readContact({ phone, email }: ContactDetailsValues) {
  return {
    phone: phone.length === 0 ? null : phone,
    email: email.length === 0 ? null : email,
  };
}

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
          initial={{ phone: member.data?.phone ?? '', email: member.data?.email ?? '' }}
          message={contactMessage}
          onSubmit={async (values, opened, onRefused) => {
            setContactMessage(null);
            const saving = saveContactDetails.mutateAsync({
              ...selectTypedFields(readContact(values), readContact(opened)),
              seen: readContact(opened),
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
