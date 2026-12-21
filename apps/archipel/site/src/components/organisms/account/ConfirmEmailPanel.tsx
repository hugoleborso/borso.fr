import { MailCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TableButton } from '@site/components/atoms/TableButton';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { useEmailConfirmation } from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';

interface ConfirmEmailPanelProps {
  readonly token: string;
  readonly onLeaveLink: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function ConfirmEmailPanel({ token, onLeaveLink }: ConfirmEmailPanelProps) {
  const { t } = useTranslation('account');
  const confirmation = useEmailConfirmation();

  return (
    <div className="flex flex-col gap-[5px]">
      <div className="flex items-center gap-2">
        <MailCheck aria-hidden="true" className="text-oak size-6" />
        <h2 className="font-display text-xl">{t('confirmEmail.title')}</h2>
      </div>
      {confirmation.error === null ? null : (
        <AccountNotice tone="refusal">{t(selectRefusalKey(confirmation.error))}</AccountNotice>
      )}
      {confirmation.isSuccess ? (
        <>
          <AccountNotice tone="success">{t('confirmEmail.done')}</AccountNotice>
          <TableButton tone="primary" size="action" onPress={onLeaveLink}>
            {t('confirmEmail.toAccount')}
          </TableButton>
        </>
      ) : (
        <TableButton
          tone="primary"
          size="action"
          isBusy={confirmation.isPending}
          onPress={() => {
            confirmation.mutate(token);
          }}
        >
          {t('confirmEmail.submit')}
        </TableButton>
      )}
    </div>
  );
}
