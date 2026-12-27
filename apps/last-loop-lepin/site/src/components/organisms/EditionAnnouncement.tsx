import clsx from 'clsx';
import { Fragment, useState } from 'react';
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
import { DateTicket } from '../atoms/DateTicket';
import { FigureStrip, type StripFigure } from '../atoms/FigureStrip';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { TabStrip } from '../molecules/TabStrip';
import { CourseCard } from './CourseCard';
import { ShotgunCard } from './ShotgunCard';

const NO_RUNNERS: readonly RankedRunnerDto[] = [];
const ID_PREFIX = 'home';

type HomeTab = 'shotgun' | 'course';

const HOME_TABS: readonly HomeTab[] = ['shotgun', 'course'];

const TAB_LABEL_KEY = {
  shotgun: 'shotgun.title',
  course: 'spectator.tabs.course',
} as const satisfies Readonly<Record<HomeTab, string>>;

const PANEL_CLASS = 'flex min-h-0 min-w-0 flex-1 flex-col gap-3 short:gap-1.5';
const UNSELECTED_PANEL_CLASS = 'max-lg:hidden';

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
  const [selected, setSelected] = useState<HomeTab>('shotgun');
  const now = new Date(nowMs);
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col gap-3 px-4 py-4 short:gap-1.5 short:py-1.5 sm:px-6 lg:grid lg:max-w-[1200px] lg:grid-cols-[520px_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-12 lg:gap-y-5 lg:px-14">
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
            <header className="flex shrink-0 flex-col gap-3 short:gap-1.5 lg:col-span-2 lg:flex-row lg:items-center lg:justify-between">
              <h1 className="m-0 whitespace-nowrap font-display text-[34px] short:text-[26px] font-black uppercase leading-none lg:text-[52px]">
                {t('nav.brand')}
              </h1>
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
            </header>
            <div className="shrink-0 lg:hidden">
              <TabStrip
                idPrefix={ID_PREFIX}
                label={t('spectator.tabs.label')}
                options={HOME_TABS.map((value) => ({ value, label: t(TAB_LABEL_KEY[value]) }))}
                selected={selected}
                onSelect={setSelected}
              />
            </div>
            <div
              role="tabpanel"
              id={`${ID_PREFIX}-panel-shotgun`}
              aria-labelledby={`${ID_PREFIX}-tab-shotgun`}
              className={clsx(PANEL_CLASS, selected !== 'shotgun' && UNSELECTED_PANEL_CLASS)}
            >
              <FigureStrip
                figures={figures}
                size="large"
                className="hidden shrink-0 border-2 border-ink lg:grid"
              />
              {listPresent(settings).map((registration) => (
                <ShotgunCard
                  key={registration.editionSlug}
                  settings={registration}
                  nowMs={nowMs}
                  locale={i18n.language}
                  place="home"
                />
              ))}
            </div>
            <div
              role="tabpanel"
              id={`${ID_PREFIX}-panel-course`}
              aria-labelledby={`${ID_PREFIX}-tab-course`}
              className={clsx(PANEL_CLASS, selected !== 'course' && UNSELECTED_PANEL_CLASS)}
            >
              <CourseCard
                edition={announced}
                ranked={NO_RUNNERS}
                now={now}
                stations={stations}
                footer={
                  <FigureStrip
                    figures={figures}
                    size="compact"
                    className="shrink-0 border-t-2 border-ink lg:hidden"
                  />
                }
              />
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
