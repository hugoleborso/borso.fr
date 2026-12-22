import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { Panel } from '@/components/atoms/Panel';

interface TrainingEmptyProps {
  onLeave: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TrainingEmpty({ onLeave }: TrainingEmptyProps) {
  const { t } = useTranslation();
  return (
    <div className="pt-6">
      <Panel title={t('training.empty.title')}>
        <p>{t('training.empty.message')}</p>
        <Button label={t('training.empty.back')} variant="primary" onActivate={onLeave} />
      </Panel>
    </div>
  );
}
