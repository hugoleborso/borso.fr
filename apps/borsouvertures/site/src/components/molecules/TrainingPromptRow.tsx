import { useTranslation } from 'react-i18next';
import { TrainingPrompt } from '@/components/atoms/TrainingPrompt';
import { TrainingShowButton } from '@/components/atoms/TrainingShowButton';

interface TrainingPromptRowProps {
  prompt: string;
  isAnswered: boolean;
  onShowAnswer: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TrainingPromptRow({ prompt, isAnswered, onShowAnswer }: TrainingPromptRowProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3 min-h-11">
      <TrainingPrompt text={prompt} />
      <TrainingShowButton
        label={t('training.show')}
        isDisabled={isAnswered}
        onActivate={onShowAnswer}
      />
    </div>
  );
}
