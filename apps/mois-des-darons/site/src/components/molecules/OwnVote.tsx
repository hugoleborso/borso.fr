import type { Vote } from '@domain/competition.types';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

interface OwnVoteProps {
  readonly vote: Vote;
  readonly canChange: boolean;
  readonly onChange: () => void;
}

// @FollowsBlueprint molecule-presentational
export function OwnVote({ vote, canChange, onChange }: OwnVoteProps) {
  const { t } = useTranslation();
  const isPoints = vote.kind === 'points';
  return (
    <div className="flex min-h-15 items-center gap-4 bg-sunk pl-4">
      <span className="flex-1 text-base font-bold">{t('tasks.vote.own')}</span>
      <span className="pr-4 font-display text-3xl">
        {isPoints ? vote.points : t('tasks.vote.refusal')}
      </span>
      {canChange ? (
        <Button
          variant="strong"
          size="icon"
          aria-label={t('tasks.vote.change')}
          title={t('tasks.vote.change')}
          onClick={onChange}
        >
          <Icon name="edit" className="size-5" />
        </Button>
      ) : null}
    </div>
  );
}
