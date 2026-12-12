import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { listPresent } from '../../lib/optional.utils';
import type { RegistrationDto, RunnerProfileDto } from '../../lib/race.types';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { Show } from '../atoms/Show';
import { ActionLink } from '../molecules/ActionLink';
import {
  formatEuros,
  hasEmergencyContact,
  hasSignedCurrentWaiver,
  selectPaidAmountCents,
  selectRegistrationPath,
  selectSeatStatusLabelKey,
} from './registration-status.core';

const TEAM_PATH = '/equipe';

const ROW_CLASS =
  'flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0';
const ROW_LABEL_CLASS = 'font-mono text-[11px] uppercase tracking-[0.1em] text-ink-3';
const ROW_VALUE_CLASS = 'm-0 text-right text-[15px] font-semibold';

interface SummaryRowProps {
  readonly label: string;
  readonly value: string;
}

function SummaryRow({ label, value }: SummaryRowProps) {
  return (
    <div className={ROW_CLASS}>
      <dt className={ROW_LABEL_CLASS}>{label}</dt>
      <dd className={ROW_VALUE_CLASS}>{value}</dd>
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
    <div
      className="flex flex-col gap-1.5 border-2 border-ink bg-card p-4"
      data-testid="paid-ticket"
    >
      <span className="font-display text-[32px] font-black uppercase leading-[0.92]">
        {t('account.registration.paid-edition', { year: editionYear })}
      </span>
      <span className="font-mono text-[12px] uppercase tabular-nums">
        {t('account.registration.paid-amount', { amount })}
      </span>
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
    <section className="flex flex-col gap-3 border-2 border-ink bg-card p-4">
      <h2 className="m-0 font-display text-[22px] font-black uppercase">
        {t('account.registration.title')}
      </h2>
      <Show when={registration === null}>
        <p className="m-0 text-[15px] text-ink-3">{t('account.registration.none')}</p>
        <ActionLink href={selectRegistrationPath(null)}>
          {t('account.registration.shotgun')}
        </ActionLink>
      </Show>
      {listPresent(registration).map((current) => (
        <div key={current.requestId} className="flex flex-col gap-3">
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
          <Show when={current.team !== null}>
            <ActionLink href={TEAM_PATH} variant="secondary">
              {t('account.registration.team')}
            </ActionLink>
          </Show>
          {listPresent(current.runnerSlug).map((runnerSlug) => (
            <ActionLink
              key="runner-sheet"
              href={composeEditionRunnerPath(current.editionSlug, runnerSlug)}
              variant="secondary"
            >
              {t('account.registration.runner-sheet')}
            </ActionLink>
          ))}
          {listPresent(current.whatsappUrl).map((whatsappUrl) => (
            <a
              key="whatsapp"
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[12px] uppercase tracking-[0.1em] text-ink underline"
            >
              {t('account.registration.whatsapp')}
            </a>
          ))}
        </div>
      ))}
    </section>
  );
}
