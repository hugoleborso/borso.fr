/** @Feature auth */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { RecordName } from '../atoms/RecordName';
import { Card } from '../atoms/Card';
import { ReadStatus } from '../molecules/ReadStatus';

// @FollowsBlueprint organism-query-owning
export function SignedInMemberCard(): JSX.Element {
  const { t } = useTranslation();
  const member = useSignedInMember();
  return (
    <Card className="px-4 py-2 sm:p-6">
      <p className="text-label tracking-wider uppercase text-ink-soft">{t('account.signedInAs')}</p>
      <ReadStatus outcome={selectReadOutcome([member])}>
        <p className="text-title text-ink m-0">
          <RecordName
            keptLines="one"
            name={`${member.data?.firstName ?? '—'} (${member.data?.username ?? '—'})`}
          />
        </p>
      </ReadStatus>
    </Card>
  );
}
