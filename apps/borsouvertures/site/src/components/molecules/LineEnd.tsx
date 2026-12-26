import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { PromptLine } from '@/components/atoms/PromptLine';
import { StageActions } from '@/components/atoms/StageActions';

interface LineEndProps {
  knownCount: number;
  moveCount: number;
  isNewlyLearned: boolean;
  nextLabel: string;
  banner: ReactNode;
  onStepThrough: () => void;
  onNext: () => void;
}

// @FollowsBlueprint molecule-presentational
export function LineEnd({
  knownCount,
  moveCount,
  isNewlyLearned,
  nextLabel,
  banner,
  onStepThrough,
  onNext,
}: LineEndProps) {
  const { t } = useTranslation();
  return (
    <>
      <div role="status" aria-live="polite">
        <PromptLine
          lead={t('decks.line-pass.known', { count: knownCount, total: moveCount })}
          detail={isNewlyLearned ? t('decks.line-pass.learned') : ''}
          leadFont="text"
        />
      </div>
      {banner}
      <StageActions>
        <Button label={t('decks.line-pass.step-through')} onActivate={onStepThrough} />
        <Button label={nextLabel} variant="primary" onActivate={onNext} />
      </StageActions>
    </>
  );
}
