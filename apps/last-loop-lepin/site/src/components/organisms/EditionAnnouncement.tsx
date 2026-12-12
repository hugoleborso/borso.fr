import { useTranslation } from 'react-i18next';
import { countDaysUntil, formatRaceDays } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import type {
  PublicRegistrationSettingsDto,
  RaceEditionDto,
  RankedRunnerDto,
  StationDto,
} from '../../lib/race.types';
import { DateTicket } from '../atoms/DateTicket';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { CourseMap } from './CourseMap';
import { ShotgunCard } from './ShotgunCard';

const NO_RUNNERS: readonly RankedRunnerDto[] = [];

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
    <div className="mx-auto grid w-full max-w-xl content-start gap-4 px-4 pt-6 pb-6 sm:px-6 lg:max-w-none lg:grid-cols-2 lg:items-start">
      <Show when={edition === null}>
        <MonoNote>{t('spectator.no-announced-edition')}</MonoNote>
      </Show>
      {listPresent(edition).map((announced) => (
        <DateTicket
          key={announced.slug}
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
      ))}
      {listPresent(settings).map((registration) => (
        <ShotgunCard
          key={registration.editionSlug}
          settings={registration}
          nowMs={nowMs}
          locale={i18n.language}
          hasAction
        />
      ))}
      {listPresent(edition).map((announced) => (
        <div key={announced.slug} className="border-2 border-ink bg-card">
          <CourseMap edition={announced} ranked={NO_RUNNERS} now={now} stations={stations} />
        </div>
      ))}
    </div>
  );
}
