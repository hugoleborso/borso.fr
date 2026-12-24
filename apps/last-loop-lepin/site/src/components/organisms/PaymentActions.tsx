import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Show } from '../atoms/Show';
import { ActionLink } from '../molecules/ActionLink';

const TEAM_PATH = '/equipe';

interface PaymentActionsProps {
  readonly hasTeam: boolean;
  readonly canWithdraw: boolean;
  readonly isWithdrawing: boolean;
  readonly onWithdraw: () => void;
}

// @FollowsBlueprint organism-presentational
export function PaymentActions({
  hasTeam,
  canWithdraw,
  isWithdrawing,
  onWithdraw,
}: PaymentActionsProps) {
  const { t } = useTranslation();
  return (
    <div className="grid shrink-0 auto-cols-fr grid-flow-col gap-2">
      <Show when={hasTeam}>
        <ActionLink href={TEAM_PATH} variant="compact">
          {t('payment.my-team')}
        </ActionLink>
      </Show>
      <Show when={canWithdraw}>
        <Button variant="danger" size="small" disabled={isWithdrawing} onClick={onWithdraw}>
          {t('payment.withdraw')}
        </Button>
      </Show>
    </div>
  );
}
