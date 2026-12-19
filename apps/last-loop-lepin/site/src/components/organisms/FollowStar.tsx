import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { Icon } from '../atoms/Icon';

const STAR_CLASS =
  'flex min-h-11 min-w-11 shrink-0 items-center justify-center border-0 bg-transparent p-0 disabled:opacity-60';

const STAR_TONE_CLASS: Readonly<Record<'followed' | 'not-followed', string>> = {
  followed: 'text-rust',
  'not-followed': 'text-ink',
};

interface FollowStarProps {
  readonly runnerName: string;
  readonly isFollowing: boolean;
  readonly isPending: boolean;
  readonly onToggle: () => void;
}

// @FollowsBlueprint organism-presentational
export function FollowStar({ runnerName, isFollowing, isPending, onToggle }: FollowStarProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className={clsx(STAR_CLASS, STAR_TONE_CLASS[isFollowing ? 'followed' : 'not-followed'])}
      aria-pressed={isFollowing}
      aria-label={t(selectLabel(isFollowing, 'follow.stop', 'follow.start'), { name: runnerName })}
      disabled={isPending}
      onClick={onToggle}
    >
      <Icon name="star" isFilled={isFollowing} />
    </button>
  );
}
