import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';

// @FollowsBlueprint molecule-presentational
export function InstallSteps() {
  const { t } = useTranslation();
  return (
    <ol className="flex items-center gap-2 text-[0.9375rem] leading-tight font-bold">
      <li className="flex items-center gap-2">
        <Icon name="share" className="size-6 shrink-0" />
        <span className="sr-only">{t('install.share')}</span>
      </li>
      <Icon name="open" className="size-4 shrink-0" strokeWidth={3} />
      <li className="flex items-center gap-2">
        <Icon name="home-screen" className="size-6 shrink-0" />
        {t('install.home-screen')}
      </li>
    </ol>
  );
}
