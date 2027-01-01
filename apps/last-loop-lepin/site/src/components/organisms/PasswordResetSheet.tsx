import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminRegistrationRowDto } from '../../lib/race.types';
import { BottomSheet } from '../molecules/BottomSheet';
import type { AdminErrorMessage } from './admin-errors.core';
import { PasswordResetForm } from './PasswordResetForm';
import { RefusalText } from './RefusalText';
import { selectRowDisplayName } from './registrations-panel.core';
import type { ReportFailure } from './send-about.utils';

interface PasswordResetSheetProps {
  readonly row: AdminRegistrationRowDto;
  readonly onFailureChange: ReportFailure;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-presentational
export function PasswordResetSheet({ row, onFailureChange, onClose }: PasswordResetSheetProps) {
  const { t } = useTranslation();
  const [refusal, setRefusal] = useState<AdminErrorMessage | null>(null);
  const name = selectRowDisplayName(row, t('admin.registrations.unclaimed'));
  return (
    <BottomSheet
      title={t('admin.password-reset.row-action')}
      closeLabel={t('common.action.close')}
      onClose={onClose}
    >
      <p className="m-0 break-words font-semibold">{name}</p>
      <PasswordResetForm
        idPrefix={`password-reset-${row.requestId}`}
        email={row.email}
        runnerName={name}
        asksEmail={false}
        onFailureChange={(change) => {
          setRefusal(change);
          onFailureChange(change);
        }}
      />
      <RefusalText failure={refusal} isNamedAround />
    </BottomSheet>
  );
}
