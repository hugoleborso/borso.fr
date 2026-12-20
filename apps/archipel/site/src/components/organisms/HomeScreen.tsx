import { useTranslation } from 'react-i18next';
import { ParchmentPanel } from '@site/components/atoms/ParchmentPanel';

// @FollowsBlueprint organism-presentational
export function HomeScreen() {
  const { t } = useTranslation();

  return (
    <main className="bg-table text-ink flex min-h-dvh flex-col items-center justify-center p-4 sm:p-8">
      <ParchmentPanel>
        <h1 className="font-display text-4xl">{t('app.name')}</h1>
        <p className="text-base">{t('app.tagline')}</p>
        <p className="text-muted text-sm">{t('home.preparing')}</p>
      </ParchmentPanel>
    </main>
  );
}
