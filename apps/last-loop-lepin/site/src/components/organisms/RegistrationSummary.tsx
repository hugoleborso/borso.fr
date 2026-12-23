import { hasEmergencyContact } from '@domain/runner-profile.core';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { navigate } from '../../lib/navigation';
import { listPresent } from '../../lib/optional.utils';
import type { RegistrationDto, RunnerProfileDto } from '../../lib/race.types';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import { ActionLink } from '../molecules/ActionLink';
import {
  formatEuros,
  hasSignedCurrentWaiver,
  selectPaidAmountCents,
  selectRegistrationPath,
  selectSeatStatusLabelKey,
} from './registration-status.core';

const TEAM_PATH = '/equipe';
const RECEIPT_PATH = '/recu';

const ROW_CLASS =
  'flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0';
const ROW_LABEL_CLASS = 'font-mono text-[11px] uppercase tracking-[0.1em] text-ink-3';
const ROW_VALUE_CLASS = 'm-0 text-right text-[15px] font-semibold';

type SummaryValueTone = 'plain' | 'done';

const VALUE_TONE_CLASS: Readonly<Record<SummaryValueTone, string>> = {
  plain: '',
  done: 'bg-forest px-2 py-0.5 font-mono text-[13px] uppercase text-paper',
};

interface SummaryRowProps {
  readonly label: string;
  readonly value: string;
  readonly tone?: SummaryValueTone;
}

function SummaryRow({ label, value, tone = 'plain' }: SummaryRowProps) {
  return (
    <div className={ROW_CLASS}>
      <dt className={ROW_LABEL_CLASS}>{label}</dt>
      <dd className={clsx(ROW_VALUE_CLASS, VALUE_TONE_CLASS[tone])}>{value}</dd>
    </div>
  );
}

interface PaidTicketProps {
  readonly editionYear: string;
  readonly amount: string;
}

function PaidTicket({ editionYear, amount }: PaidTicketProps) {
  const { t } = useTranslation();
  return (
    <div className="flex border-2 border-ink bg-card" data-testid="paid-ticket">
      <div className="flex min-w-0 flex-1 flex-col gap-1 px-4 py-3">
        <span className="font-display text-[28px] font-black uppercase leading-[0.92]">
          {t('account.registration.paid-edition', { year: editionYear })}
        </span>
        <span className="font-mono text-[12px] uppercase tabular-nums">
          {t('account.registration.paid-amount', { amount })}
        </span>
      </div>
      <a
        href={RECEIPT_PATH}
        className="flex w-[92px] shrink-0 flex-col items-center justify-center gap-1 border-l-2 border-dashed border-ink bg-sky text-ink no-underline"
        onClick={(event) => {
          event.preventDefault();
          navigate(RECEIPT_PATH);
        }}
      >
        <Icon name="download" />
        <span className="font-mono text-[11px] uppercase">{t('account.registration.receipt')}</span>
      </a>
    </div>
  );
}

interface RegistrationSummaryProps {
  readonly registration: RegistrationDto | null;
  readonly profile: RunnerProfileDto | null;
  readonly locale: string;
  readonly editionYear: string;
}

// @FollowsBlueprint organism-presentational
export function RegistrationSummary({
  registration,
  profile,
  locale,
  editionYear,
}: RegistrationSummaryProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-2 border-2 border-ink bg-card p-3">
      <Show when={registration === null}>
        <p className="m-0 text-[15px] text-ink-3">{t('account.registration.none')}</p>
        <ActionLink href={selectRegistrationPath(null)}>
          {t('account.registration.shotgun')}
        </ActionLink>
      </Show>
      {listPresent(registration).map((current) => (
        <div key={current.requestId} className="flex flex-col gap-2">
          {listPresent(selectPaidAmountCents(current)).map((paidCents) => (
            <PaidTicket
              key="paid"
              editionYear={editionYear}
              amount={formatEuros(paidCents, locale)}
            />
          ))}
          <dl className="m-0 flex flex-col">
            <SummaryRow
              label={t('account.registration.status')}
              value={t(selectSeatStatusLabelKey(current.status))}
            />
            {listPresent(current.paymentInstructions).map((instructions) => (
              <SummaryRow
                key="amount"
                label={t('account.registration.amount')}
                value={formatEuros(instructions.amountCents, locale)}
              />
            ))}
            <SummaryRow
              label={t('account.registration.waiver')}
              tone={hasSignedCurrentWaiver(current.waiver) ? 'done' : 'plain'}
              value={t(
                selectLabel(
                  hasSignedCurrentWaiver(current.waiver),
                  'account.registration.waiver-signed',
                  'account.registration.waiver-unsigned',
                ),
              )}
            />
            <SummaryRow
              label={t('account.registration.emergency-contact')}
              value={t(
                selectLabel(
                  hasEmergencyContact(profile),
                  'account.registration.yes',
                  'account.registration.no',
                ),
              )}
            />
            {listPresent(current.bibLabel).map((bibLabel) => (
              <SummaryRow key="bib" label={t('account.registration.bib')} value={bibLabel} />
            ))}
          </dl>
          <ActionLink href={selectRegistrationPath(current)}>
            {t('account.registration.continue')}
          </ActionLink>
          <div className="grid auto-cols-fr grid-flow-col gap-2 empty:hidden">
            <Show when={current.team !== null}>
              <ActionLink href={TEAM_PATH} variant="compact">
                {t('account.registration.team')}
              </ActionLink>
            </Show>
            {listPresent(current.runnerSlug).map((runnerSlug) => (
              <ActionLink
                key="runner-sheet"
                href={composeEditionRunnerPath(current.editionSlug, runnerSlug)}
                variant="compact"
              >
                {t('account.registration.runner-sheet')}
              </ActionLink>
            ))}
          </div>
          {listPresent(current.whatsappUrl).map((whatsappUrl) => (
            <a
              key="whatsapp"
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-center font-mono text-[12px] uppercase tracking-[0.1em] text-ink underline"
            >
              {t('account.registration.whatsapp')}
            </a>
          ))}
        </div>
      ))}
    </section>
  );
}
