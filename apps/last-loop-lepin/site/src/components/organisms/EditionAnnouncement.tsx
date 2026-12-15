import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import {
  countDaysUntil,
  formatElevationMetres,
  formatLocaleKilometres,
  formatRaceDays,
} from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import type {
  PublicRegistrationSettingsDto,
  RaceEditionDto,
  RankedRunnerDto,
  StationDto,
} from '../../lib/race.types';
import { BrandLogo } from '../atoms/BrandLogo';
import { DateTicket } from '../atoms/DateTicket';
import { FigureStrip, type StripFigure } from '../atoms/FigureStrip';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { CourseMap } from './CourseMap';
import { ShotgunCard } from './ShotgunCard';

const NO_RUNNERS: readonly RankedRunnerDto[] = [];
const BRAND_LOGO_WIDTH_PX = 150;

interface EditionAnnouncementProps {
  readonly edition: RaceEditionDto | null;
  readonly settings: PublicRegistrationSettingsDto | undefined;
  readonly stations: readonly StationDto[];
  readonly nowMs: number;
}

// @FollowsBlueprint organism-presentational
export function EditionAnnouncement({
  edition,
  settings,
  stations,
  nowMs,
}: EditionAnnouncementProps) {
  const { t, i18n } = useTranslation();
  const now = new Date(nowMs);
  return (
    <div className="mx-auto grid w-full max-w-xl content-start gap-4 px-4 pt-6 pb-6 sm:px-6 lg:max-w-[1200px] lg:grid-cols-[520px_minmax(0,1fr)] lg:items-stretch lg:gap-12 lg:px-14 lg:pt-9">
      <Show when={edition === null}>
        <MonoNote>{t('spectator.no-announced-edition')}</MonoNote>
      </Show>
      {listPresent(edition).map((announced) => {
        const figures: readonly StripFigure[] = [
          {
            key: 'distance',
            value: formatLocaleKilometres(announced.gpx.distanceMeters, i18n.language),
            unit: t('spectator.figures.kilometres'),
          },
          {
            key: 'climb',
            value: t('spectator.figures.climb', {
              metres: formatElevationMetres(announced.gpx.elevationGainMeters),
            }),
            unit: t('spectator.figures.metres'),
          },
          {
            key: 'limit',
            value: t('spectator.figures.limit', { minutes: announced.intervalMinutes }),
            unit: t('spectator.figures.max'),
          },
        ];
        return (
          <Fragment key={announced.slug}>
            <div className="flex flex-col gap-4 lg:gap-[22px]">
              <div className="hidden items-center gap-5 lg:flex">
                <BrandLogo width={BRAND_LOGO_WIDTH_PX} label={t('nav.brand')} />
                <div className="flex flex-col gap-1">
                  <h1 className="m-0 font-display text-[64px] font-black uppercase leading-[0.92]">
                    {t('nav.brand')}
                  </h1>
                  <span className="font-serif text-[22px] italic">{t('spectator.location')}</span>
                </div>
              </div>
              <DateTicket
                dates={formatRaceDays(
                  new Date(announced.startsAt),
                  new Date(announced.endsAt),
                  i18n.language,
                  '2-digit',
                )}
                place={t('spectator.location')}
                countdown={t('spectator.days-left', {
                  count: countDaysUntil(new Date(announced.startsAt), now),
                })}
              />
              <FigureStrip
                figures={figures}
                size="large"
                className="hidden border-2 border-ink lg:grid"
              />
              {listPresent(settings).map((registration) => (
                <ShotgunCard
                  key={registration.editionSlug}
                  settings={registration}
                  nowMs={nowMs}
                  locale={i18n.language}
                  hasAction
                />
              ))}
            </div>
            <div className="flex flex-col border-2 border-ink bg-card">
              <CourseMap
                edition={announced}
                ranked={NO_RUNNERS}
                now={now}
                stations={stations}
                hasSummary={false}
              />
              <FigureStrip
                figures={figures}
                size="compact"
                className="border-t-2 border-ink lg:hidden"
              />
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
