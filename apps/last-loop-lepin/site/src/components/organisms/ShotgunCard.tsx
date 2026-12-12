import { Icon } from '../atoms/Icon';
import { useTranslation } from 'react-i18next';
import { formatRaceDate, formatTimeOfDay } from '../../lib/formatters.utils';
import { selectLabel } from '../../lib/label.utils';
import { listPresent } from '../../lib/optional.utils';
import type { PublicRegistrationSettingsDto } from '../../lib/race.types';
import { Show } from '../atoms/Show';
import { StubTicket } from '../atoms/StubTicket';
import { ActionLink } from '../molecules/ActionLink';
import { selectPushBellScope } from './push-permission.core';
import { PushAlertToggle } from './PushAlertToggle';
import { formatEuros } from './registration-status.core';
import {
  areOfferedKindsFull,
  countOfferedSeats,
  listOfferedKinds,
  selectPriceCents,
  selectPriceLabelKey,
  selectSeatsLabelKey,
  selectSeatTally,
  selectShotgunPhase,
  splitCountdown,
} from './shotgun-card.core';

const SHOTGUN_PATH = '/shotgun';

const COUNTDOWN_UNITS = [
  { part: 'days', labelKey: 'shotgun.unit.days' },
  { part: 'hours', labelKey: 'shotgun.unit.hours' },
  { part: 'minutes', labelKey: 'shotgun.unit.minutes' },
  { part: 'seconds', labelKey: 'shotgun.unit.seconds' },
] as const;

interface ShotgunCardProps {
  readonly settings: PublicRegistrationSettingsDto;
  readonly nowMs: number;
  readonly locale: string;
  readonly hasAction: boolean;
}

// @FollowsBlueprint organism-presentational
export function ShotgunCard({ settings, nowMs, locale, hasAction }: ShotgunCardProps) {
  const { t } = useTranslation();
  const phase = selectShotgunPhase(settings.shotgunOpensAt, nowMs);
  const opensAt = listPresent(settings.shotgunOpensAt).map((instant) => new Date(instant));
  const countdown = splitCountdown((opensAt[0]?.getTime() ?? nowMs) - nowMs);
  const isFull = phase === 'open' && areOfferedKindsFull(settings);

  return (
    <section
      className="flex flex-col gap-3 border-2 border-ink bg-forest p-4 text-paper"
      aria-labelledby="shotgun-card-title"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="shotgun-card-title"
          className="m-0 font-display text-[34px] font-black uppercase leading-none"
        >
          {t('shotgun.title')}
        </h2>
        <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.1em]">
          {listOfferedKinds(settings)
            .map((kind) => t(selectSeatsLabelKey(kind), { ...selectSeatTally(settings, kind) }))
            .join(' · ')}
        </span>
      </div>
      <Show when={phase === 'unscheduled'}>
        <p className="m-0 font-mono text-[13px]">{t('shotgun.unscheduled')}</p>
      </Show>
      {opensAt.map((instant) => (
        <p key="opens-at" className="m-0 flex items-center gap-2 font-mono text-[13px] uppercase">
          <Icon name="calendar" />
          {t('shotgun.opens-at', {
            date: formatRaceDate(instant, locale),
            time: formatTimeOfDay(instant, locale),
          })}
        </p>
      ))}
      <Show when={phase === 'before-opening'}>
        <div
          role="timer"
          aria-label={t('shotgun.countdown-label')}
          className="grid grid-cols-4 gap-2"
        >
          {COUNTDOWN_UNITS.map((unit) => (
            <div
              key={unit.part}
              className="flex flex-col items-center border-2 border-paper/60 py-2"
            >
              <span className="font-display text-[30px] font-black tabular-nums leading-none">
                {countdown[unit.part]}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em]">
                {t(unit.labelKey)}
              </span>
            </div>
          ))}
        </div>
      </Show>
      {listOfferedKinds(settings).flatMap((kind) =>
        listPresent(selectPriceCents(settings, kind)).map((priceCents) => (
          <p key={kind} className="m-0 font-mono text-[12px] uppercase">
            {t(selectPriceLabelKey(kind), { amount: formatEuros(priceCents, locale) })}
          </p>
        )),
      )}
      <Show when={isFull}>
        <StubTicket
          testId="shotgun-full"
          title={t('shotgun.full.title')}
          stub={t('shotgun.full.seats', {
            taken: countOfferedSeats(settings),
            count: countOfferedSeats(settings),
          })}
        />
      </Show>
      <PushAlertToggle scope={selectPushBellScope(phase)} />
      <Show when={hasAction && isFull}>
        <ActionLink href={SHOTGUN_PATH}>{t('shotgun.full.waitlist')}</ActionLink>
      </Show>
      <Show when={hasAction && !isFull}>
        <ActionLink href={SHOTGUN_PATH}>
          {t(selectLabel(phase === 'open', 'shotgun.take-my-bib', 'shotgun.prepare'))}
        </ActionLink>
      </Show>
    </section>
  );
}
