import { useTranslation } from 'react-i18next';
import { Button } from '../components/atoms/Button';
import { EntranceLayout } from '../components/organisms/EntranceLayout';
import { GoalForm } from '../components/organisms/GoalForm';

interface GoalInvitationPageProps {
  readonly isLockedAtOnce: boolean;
  readonly onLeave: () => void;
}

// @FollowsBlueprint route-one-screen-at-a-time
export function GoalInvitationPage({ isLockedAtOnce, onLeave }: GoalInvitationPageProps) {
  const { t } = useTranslation();
  return (
    <EntranceLayout>
      <h2 className="mb-3 font-display text-4xl leading-tight uppercase">{t('goal.title')}</h2>
      <GoalForm goalPoints={null} isLockedAtOnce={isLockedAtOnce} onSaved={onLeave}>
        <Button variant="bare" onClick={onLeave}>
          {t('goal.later')}
        </Button>
      </GoalForm>
    </EntranceLayout>
  );
}
