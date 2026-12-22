import { useTranslation } from 'react-i18next';
import { Panel } from '@/components/atoms/Panel';

// @FollowsBlueprint organism-shell
export function GamesScreen() {
  const { t } = useTranslation();
  return (
    <Panel title={t('tab-bar.games')}>
      <p className="text-ink-muted">{t('train.coming')}</p>
    </Panel>
  );
}
