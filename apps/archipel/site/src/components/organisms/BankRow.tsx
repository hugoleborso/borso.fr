import type { SeatView } from '@domain/views/seat-view.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { projectBank, selectBankConcept, selectBankLabelKey } from '@site/lib/bank.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface BankRowProps {
  readonly view: SeatView;
}

const ICON_SIZE = 16;

// @FollowsBlueprint organism-presentational
export function BankRow({ view }: BankRowProps) {
  const { t } = useTranslation('game');
  return (
    <div
      className="bg-panel-face rounded-tile shadow-tile flex h-11 shrink-0 items-center gap-1 px-1.5"
      role="group"
      aria-label={t('bank.label')}
      data-testid="bank"
    >
      {projectBank(view).map((pile) => (
        <span
          key={pile.kind}
          className={clsx('flex min-w-0 flex-1 flex-col items-center', {
            'opacity-50': pile.count === 0,
          })}
          role="img"
          aria-label={t('hand.card', { card: t(selectBankLabelKey(pile.kind)), count: pile.count })}
          data-bank={pile.kind}
        >
          <CardFace colour={pile.kind} className="h-5.5 w-full max-w-9">
            <GameIcon concept={selectBankConcept(pile.kind)} size={ICON_SIZE} />
          </CardFace>
          <span className="text-sm leading-4 font-semibold">{pile.count}</span>
        </span>
      ))}
    </div>
  );
}
