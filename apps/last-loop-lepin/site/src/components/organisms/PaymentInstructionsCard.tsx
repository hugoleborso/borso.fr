import { Icon } from '../atoms/Icon';
import { useTranslation } from 'react-i18next';
import { formatRaceDate, formatTimeOfDay } from '../../lib/formatters.utils';
import { selectLabel } from '../../lib/label.utils';
import { listPresent } from '../../lib/optional.utils';
import type { PaymentInstructionsDto, RegistrationKindDto } from '../../lib/race.types';
import { Show } from '../atoms/Show';
import { CopyRow } from '../molecules/CopyRow';
import { formatEuros } from './registration-status.core';
import { selectKindLabelKey } from './shotgun-card.core';

interface PaymentInstructionsCardProps {
  readonly instructions: PaymentInstructionsDto;
  readonly kind: RegistrationKindDto;
  readonly locale: string;
  readonly transferDeclaredAt: string | null;
  readonly canDeclare: boolean;
  readonly isDeclaring: boolean;
  readonly onDeclare: () => void;
}

// @FollowsBlueprint organism-presentational
export function PaymentInstructionsCard({
  instructions,
  kind,
  locale,
  transferDeclaredAt,
  canDeclare,
  isDeclaring,
  onDeclare,
}: PaymentInstructionsCardProps) {
  const { t } = useTranslation();
  const deadline = new Date(instructions.deadline);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[12px] font-semibold uppercase tracking-[0.1em]">
        <span>{t('payment.transfer')}</span>
        <span className="text-rust">
          {t('payment.deadline', {
            date: formatRaceDate(deadline, locale),
            time: formatTimeOfDay(deadline, locale),
          })}
        </span>
      </div>
      <div className="flex items-stretch justify-between border-2 border-ink">
        <div className="flex flex-col justify-center gap-1 bg-bg-elev px-4 py-3">
          <span className="font-mono text-[11px] uppercase text-ink-3">{t('payment.edition')}</span>
          <span className="font-display text-[24px] font-black uppercase leading-none">
            {t(selectKindLabelKey(kind))}
          </span>
        </div>
        <div className="flex items-center bg-rust px-4 text-on-rust">
          <span className="font-display text-[34px] font-black leading-none">
            {formatEuros(instructions.amountCents, locale)}
          </span>
        </div>
      </div>
      <CopyRow label={t('payment.iban')} value={instructions.iban} />
      <CopyRow label={t('payment.reference')} value={instructions.reference} />
      {listPresent(instructions.weroHandle).map((handle) => (
        <CopyRow key="wero" label={t('payment.wero')} value={handle} />
      ))}
      <p className="m-0 text-[14px] text-ink-2">{t('payment.reference-hint')}</p>
      {listPresent(transferDeclaredAt).map((declaredAt) => (
        <p key="declared" className="m-0 font-mono text-[12px] uppercase text-forest">
          {t('payment.declared', { date: formatRaceDate(new Date(declaredAt), locale) })}
        </p>
      ))}
      <Show when={canDeclare}>
        <button
          type="button"
          disabled={isDeclaring}
          className="flex min-h-14 items-center justify-between gap-2 border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50"
          onClick={onDeclare}
        >
          {t(selectLabel(isDeclaring, 'payment.declaring', 'payment.declare'))}
          <Icon name="check-circle" size={22} />
        </button>
      </Show>
    </section>
  );
}
