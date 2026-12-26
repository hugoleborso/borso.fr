import { useTranslation } from 'react-i18next';
import { apiUrl } from '../../lib/api';
import { ButtonLink } from '../atoms/ButtonLink';

interface RaceOverBannerProps {
  readonly editionSlug: string;
}

// @FollowsBlueprint organism-presentational
export function RaceOverBanner({ editionSlug }: RaceOverBannerProps) {
  const { t } = useTranslation();
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-2 border-ink bg-card py-1 short:py-0 pl-3 pr-1 font-mono text-[12px]">
      <span>{t('spectator.race-over')}</span>
      <ButtonLink
        size="small"
        href={apiUrl(`/api/standings/${encodeURIComponent(editionSlug)}/csv`)}
      >
        {t('spectator.download-standings-csv')}
      </ButtonLink>
    </div>
  );
}
