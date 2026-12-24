import { useTranslation } from 'react-i18next';
import { formatElevationMetres, formatLocaleKilometres } from '../../lib/formatters.utils';
import type { RaceEditionDto } from '../../lib/race.types';
import { MonoNote } from '../atoms/MonoNote';

interface CourseSummaryProps {
  readonly edition: RaceEditionDto;
}

// @FollowsBlueprint molecule-presentational
export function CourseSummary({ edition }: CourseSummaryProps) {
  const { t, i18n } = useTranslation();
  const distance = t('common.distance', {
    kilometres: formatLocaleKilometres(edition.gpx.distanceMeters, i18n.language),
  });
  const elevation = t('common.elevation-gain', {
    metres: formatElevationMetres(edition.gpx.elevationGainMeters),
  });
  return (
    <div className="border-t border-line-soft shrink-0 px-3 py-2">
      <MonoNote>{t('course-map.summary', { distance, elevation })}</MonoNote>
    </div>
  );
}
