import { MailCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AccountButton } from '@site/components/atoms/account/AccountButton';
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
    <div className="flex flex-col gap-3">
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
          <AccountButton tone="primary" onClick={onLeaveLink}>
            {t('confirmEmail.toAccount')}
          </AccountButton>
        </>
      ) : (
        <AccountButton
          tone="primary"
          isBusy={confirmation.isPending}
          onClick={() => {
            confirmation.mutate(token);
          }}
        >
          {t('confirmEmail.submit')}
        </AccountButton>
      )}
    </div>
  );
}
