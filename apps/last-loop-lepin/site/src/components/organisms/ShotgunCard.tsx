import { Icon } from '../atoms/Icon';
import clsx from 'clsx';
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
  listKindsPricedOnCard,
  selectSeatTally,
  type ShotgunCardPlace,
  type ShotgunPhase,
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

const TITLE_TAG_BY_PLACE = { home: 'h2', shotgun: 'h1' } as const satisfies Readonly<
  Record<ShotgunCardPlace, string>
>;

const TITLE_ROW_CLASS = 'flex items-baseline justify-between gap-3';

const TITLE_ROW_CLASS_BY_PLACE: Readonly<Record<ShotgunCardPlace, string>> = {
  home: 'max-lg:contents',
  shotgun: '',
};

const TITLE_CLASS_BY_PLACE: Readonly<Record<ShotgunCardPlace, string>> = {
  home: 'max-lg:sr-only',
  shotgun: '',
};

const SEATS_CLASS =
  'flex flex-col whitespace-nowrap font-mono text-[12px] short:leading-tight font-semibold uppercase sm:flex-row sm:flex-wrap sm:gap-x-4 sm:tracking-[0.1em]';

const SEATS_CLASS_BY_PLACE: Readonly<Record<ShotgunCardPlace, string>> = {
  home: 'lg:justify-end lg:text-right',
  shotgun: 'text-right sm:justify-end',
};

const CARD_CLASS =
  'flex flex-col gap-2 border-2 border-ink bg-forest p-3 text-paper sm:gap-3 sm:p-4';

const COUNTDOWN_CARD_CLASS = 'short:gap-1 short:p-1.5';

const CARD_CLASS_BY_PLACE: Readonly<
  Record<ShotgunCardPlace, Readonly<Record<ShotgunPhase, string>>>
> = {
  home: { unscheduled: '', 'before-opening': 'short:p-2', open: '' },
  shotgun: { unscheduled: '', 'before-opening': COUNTDOWN_CARD_CLASS, open: 'short:p-2' },
};

interface ShotgunCardProps {
  readonly settings: PublicRegistrationSettingsDto;
  readonly nowMs: number;
  readonly locale: string;
  readonly place: ShotgunCardPlace;
  readonly isLatestAction?: boolean;
  readonly onAttempt?: () => void;
}

// @FollowsBlueprint organism-presentational
export function ShotgunCard({
  settings,
  nowMs,
  locale,
  place,
  isLatestAction = true,
  onAttempt,
}: ShotgunCardProps) {
  const { t } = useTranslation();
  const phase = selectShotgunPhase(settings.shotgunOpensAt, nowMs);
  const opensAt = listPresent(settings.shotgunOpensAt).map((instant) => new Date(instant));
  const countdown = splitCountdown((opensAt[0]?.getTime() ?? nowMs) - nowMs);
  const isFull = phase === 'open' && areOfferedKindsFull(settings);
  const Title = TITLE_TAG_BY_PLACE[place];
  const prices = listKindsPricedOnCard(place, settings).flatMap((kind) =>
    listPresent(selectPriceCents(settings, kind)).map((priceCents) =>
      t(selectPriceLabelKey(kind), { amount: formatEuros(priceCents, locale) }),
    ),
  );

  return (
    <section
      className={clsx(CARD_CLASS, CARD_CLASS_BY_PLACE[place][phase])}
      aria-labelledby="shotgun-card-title"
    >
      <div className={clsx(TITLE_ROW_CLASS, TITLE_ROW_CLASS_BY_PLACE[place])}>
        <Title
          id="shotgun-card-title"
          className={clsx(
            'm-0 font-display text-[34px] short:text-[26px] font-black uppercase leading-none',
            TITLE_CLASS_BY_PLACE[place],
          )}
        >
          {t('shotgun.title')}
        </Title>
        <Show when={!isFull}>
          <span className={clsx(SEATS_CLASS, SEATS_CLASS_BY_PLACE[place])}>
            {listOfferedKinds(settings).map((kind) => (
              <span key={kind}>
                {t(selectSeatsLabelKey(kind), { ...selectSeatTally(settings, kind) })}
              </span>
            ))}
          </span>
        </Show>
      </div>
      <Show when={phase === 'unscheduled'}>
        <p className="m-0 font-mono text-[13px]">{t('shotgun.unscheduled')}</p>
      </Show>
      <Show when={phase === 'before-opening'}>
        {opensAt.map((instant) => (
          <p
            key="opens-at"
            className="m-0 flex items-center gap-2 font-mono text-[11px] uppercase short:leading-none short:*:size-4 sm:text-[13px]"
          >
            <Icon name="calendar" />
            {t('shotgun.opens-at', {
              date: formatRaceDate(instant, locale),
              time: formatTimeOfDay(instant, locale),
            })}
          </p>
        ))}
        <div
          role="timer"
          aria-label={t('shotgun.countdown-label')}
          className="grid grid-cols-4 gap-2"
        >
          {COUNTDOWN_UNITS.map((unit) => (
            <div
              key={unit.part}
              className="flex items-baseline justify-center gap-1 border-2 border-paper/60 py-1 short:py-0.5"
            >
              <span className="font-display text-[26px] font-black tabular-nums leading-none">
                {countdown[unit.part]}
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.1em]">
                {t(unit.labelKey)}
              </span>
            </div>
          ))}
        </div>
      </Show>
      <Show when={prices.length > 0}>
        <p className="m-0 font-mono text-[11px] uppercase">{prices.join(' · ')}</p>
      </Show>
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
      <PushAlertToggle
        scope={selectPushBellScope(phase)}
        isLatestAction={isLatestAction}
        onAttempt={onAttempt}
      />
      <Show when={place === 'home'}>
        <ActionLink href={SHOTGUN_PATH}>
          {t(selectLabel(isFull, 'shotgun.full.waitlist', 'shotgun.take-my-bib'))}
        </ActionLink>
      </Show>
    </section>
  );
}
