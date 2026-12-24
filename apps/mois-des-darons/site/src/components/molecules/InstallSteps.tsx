import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';

const ICON_CLASS_BY_SIZE = {
  bar: 'size-5 shrink-0',
  panel: 'size-6 shrink-0',
} as const;

interface InstallStepsProps {
  readonly size: keyof typeof ICON_CLASS_BY_SIZE;
}

// @FollowsBlueprint molecule-presentational
export function InstallSteps({ size }: InstallStepsProps) {
  const { t } = useTranslation();
  return (
    <ol className="flex items-center gap-2 text-[0.9375rem] leading-tight font-bold">
      <li className="flex items-center gap-2">
        <Icon name="share" className={ICON_CLASS_BY_SIZE[size]} />
        <span className="sr-only">{t('install.share')}</span>
      </li>
      <Icon name="open" className="size-4 shrink-0" strokeWidth={3} />
      <li className="flex items-center gap-2">
        <Icon name="home-screen" className={ICON_CLASS_BY_SIZE[size]} />
        {t('install.home-screen')}
      </li>
    </ol>
  );
}
