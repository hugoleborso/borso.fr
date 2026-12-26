import { Icon } from '../atoms/Icon';
import { useTranslation } from 'react-i18next';
import { formatDayMonthNumber, formatHourMinute, formatRaceDate } from '../../lib/formatters.utils';
import { selectLabel } from '../../lib/label.utils';
import { listPresent } from '../../lib/optional.utils';
import type { PaymentInstructionsDto, RegistrationKindDto } from '../../lib/race.types';
import { Show } from '../atoms/Show';
import { CopyRow } from '../molecules/CopyRow';
import { formatEuros } from './registration-status.core';

export type PaymentPanelPlace = 'page' | 'tab';

const KIND_TITLE_KEY_BY_KIND = {
  solo: 'payment.kind-title.solo',
  relay: 'payment.kind-title.relay',
} as const satisfies Readonly<Record<RegistrationKindDto, string>>;

interface PaymentInstructionsCardProps {
  readonly place: PaymentPanelPlace;
  readonly instructions: PaymentInstructionsDto;
  readonly kind: RegistrationKindDto;
  readonly editionYear: string;
  readonly locale: string;
  readonly transferDeclaredAt: string | null;
  readonly canDeclare: boolean;
  readonly isDeclaring: boolean;
  readonly onDeclare: () => void;
}

// @FollowsBlueprint organism-presentational
export function PaymentInstructionsCard({
  place,
  instructions,
  kind,
  editionYear,
  locale,
  transferDeclaredAt,
  canDeclare,
  isDeclaring,
  onDeclare,
}: PaymentInstructionsCardProps) {
  const { t } = useTranslation();
  const deadline = new Date(instructions.deadline);

  return (
    <section className="flex flex-col gap-2 short:gap-0 short:-space-y-0.5">
      <div className="flex items-center justify-between gap-2 short:pb-0.5 font-mono text-[12px] font-semibold uppercase tracking-[0.1em]">
        <Show when={place === 'page'}>
          <span>{t('payment.transfer')}</span>
        </Show>
        <span className="bg-ink px-2.5 py-1 short:py-0 short:leading-tight text-paper">
          {t('payment.deadline', {
            date: formatDayMonthNumber(deadline),
            time: formatHourMinute(deadline),
          })}
        </span>
      </div>
      <div className="flex items-stretch border-2 border-ink bg-card">
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-1.5 short:flex-row short:flex-wrap short:items-baseline short:justify-start short:gap-x-2 short:gap-y-0 short:px-3 short:py-0.5">
          <span className="font-mono text-[12px] font-semibold uppercase tracking-[2px]">
            {t('payment.edition', { year: editionYear })}
          </span>
          <span className="font-display text-[26px] short:text-[22px] font-black uppercase leading-none">
            {t(KIND_TITLE_KEY_BY_KIND[kind])}
          </span>
        </div>
        <div className="flex w-28 shrink-0 items-center justify-center border-l-2 border-dashed border-ink bg-rust text-on-rust">
          <span className="font-display text-[28px] short:text-[24px] font-black leading-none">
            {formatEuros(instructions.amountCents, locale)}
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-2 short:gap-0 short:-space-y-0.5">
        <CopyRow label={t('payment.iban')} value={instructions.iban} />
        <CopyRow label={t('payment.reference')} value={instructions.reference} />
        {listPresent(instructions.weroHandle).map((handle) => (
          <CopyRow key="wero" label={t('payment.wero')} value={handle} />
        ))}
      </div>
      {listPresent(transferDeclaredAt).map((declaredAt) => (
        <p key="declared" className="m-0 short:pt-1.5 font-mono text-[12px] uppercase text-forest">
          {t('payment.declared', { date: formatRaceDate(new Date(declaredAt), locale) })}
        </p>
      ))}
      <Show when={canDeclare}>
        <button
          type="button"
          disabled={isDeclaring}
          className="flex min-h-12 items-center justify-between gap-2 border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50"
          onClick={onDeclare}
        >
          {t(selectLabel(isDeclaring, 'payment.declaring', 'payment.declare'))}
          <Icon name="check-circle" size={22} />
        </button>
      </Show>
    </section>
  );
}
