import { useTranslation } from 'react-i18next';
import { Show } from '../atoms/Show';

interface RaceReadStateProps {
  readonly isReading: boolean;
}

// @FollowsBlueprint branchless-render
export function RaceReadState({ isReading }: RaceReadStateProps) {
  const { t } = useTranslation();
  return (
    <Show when={isReading}>
      <p className="m-0 p-4 text-ink-3 group-has-[[data-first-read-failed]]/app:hidden sm:p-6">
        {t('common.loading')}
      </p>
    </Show>
  );
}
