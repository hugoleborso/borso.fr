import { GameIcon } from '@site/components/atoms/GameIcon';
import { TableButton } from '@site/components/atoms/TableButton';
import { useEscapeKey } from '@site/lib/escape-key.hook';
import { useTranslation } from 'react-i18next';

interface TradeActionsProps {
  readonly isCounter: boolean;
  readonly canSend: boolean;
  readonly canTradeWithBank: boolean;
  readonly bankRate: number | null;
  readonly onCancel: () => void;
  readonly onSend: () => void;
  readonly onTradeWithBank: () => void;
}

const ICON_SIZE = 20;

// @FollowsBlueprint organism-presentational
export function TradeActions({
  isCounter,
  canSend,
  canTradeWithBank,
  bankRate,
  onCancel,
  onSend,
  onTradeWithBank,
}: TradeActionsProps) {
  const { t } = useTranslation('game');
  useEscapeKey(onCancel, 'band');
  return (
    <div className="flex gap-2.5 landscape:max-lg:flex-wrap" data-testid="trade-actions">
      <TableButton tone="paper" size="band-round" label={t('cancel')} onPress={onCancel}>
        <GameIcon concept="marker.refuse" size={ICON_SIZE} />
      </TableButton>
      {isCounter ? null : (
        <TableButton
          tone="paper"
          size="band"
          className="shrink-0 landscape:max-lg:flex-1"
          label={bankRate === null ? t('trade.bank') : t('trade.bankAtRate', { rate: bankRate })}
          isDisabled={!canTradeWithBank}
          onPress={onTradeWithBank}
        >
          <GameIcon concept="ui.bank" size={ICON_SIZE} />
          {bankRate === null ? null : (
            <span data-testid="bank-rate">{t('board.portRate', { rate: bankRate })}</span>
          )}
        </TableButton>
      )}
      <TableButton
        tone="go"
        size="band"
        className="min-w-0 flex-1 landscape:max-lg:order-first landscape:max-lg:basis-full"
        isDisabled={!canSend}
        onPress={onSend}
      >
        <GameIcon
          concept={isCounter ? 'action.offer-trade' : 'ui.send-offer'}
          size={ICON_SIZE}
          className="shrink-0"
        />
        {isCounter ? t('trade.counter') : t('trade.send')}
      </TableButton>
    </div>
  );
}
