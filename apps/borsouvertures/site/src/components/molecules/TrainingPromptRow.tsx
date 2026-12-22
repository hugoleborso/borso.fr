import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TrainingPrompt } from '@/components/atoms/TrainingPrompt';
import { TrainingShowButton } from '@/components/atoms/TrainingShowButton';

interface TrainingPromptRowProps {
  coach: ReactNode;
  prompt: string;
  isAnswered: boolean;
  onShowAnswer: () => void;
}

const BUBBLE_CLASS =
  'relative flex flex-1 min-w-0 px-4 py-3 rounded-card border-(length:--border-card) border-outline ' +
  'bg-bubble text-on-bubble shadow-bubble animate-say ' +
  'before:absolute before:-left-1.5 before:bottom-5 before:size-(--bubble-tail) before:rotate-45 before:rounded-sm before:bg-bubble before:-z-1';

// @FollowsBlueprint molecule-presentational
export function TrainingPromptRow({
  coach,
  prompt,
  isAnswered,
  onShowAnswer,
}: TrainingPromptRowProps) {
  const { t } = useTranslation();
  const showButton = (
    <TrainingShowButton
      label={t('training.show')}
      isDisabled={isAnswered}
      onActivate={onShowAnswer}
    />
  );
  if (coach === null) {
    return (
      <div className="flex items-center gap-3 min-h-11">
        <TrainingPrompt text={prompt} />
        {showButton}
      </div>
    );
  }
  return (
    <div className="flex flex-col pt-3">
      <div className="isolate flex items-center gap-4">
        <div className="w-24 shrink-0 origin-bottom animate-coach-in">{coach}</div>
        <div className={BUBBLE_CLASS}>
          <TrainingPrompt text={prompt} />
        </div>
      </div>
      <div className="relative z-1 self-end -mb-11">{showButton}</div>
    </div>
  );
}
