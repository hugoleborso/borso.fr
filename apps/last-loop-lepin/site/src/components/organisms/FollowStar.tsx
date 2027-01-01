import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { Icon } from '../atoms/Icon';
import type { FollowStars } from './follow-stars.hook';

const STAR_CLASS =
  'flex min-h-11 min-w-11 shrink-0 items-center justify-center border-0 bg-transparent p-0 disabled:opacity-60';

const STAR_TONE_CLASS: Readonly<Record<'followed' | 'not-followed', string>> = {
  followed: 'text-rust',
  'not-followed': 'text-ink',
};

interface FollowStarProps {
  readonly runnerSlug: string;
  readonly runnerName: string;
  readonly isFollowing: boolean;
  readonly sends: FollowStars['sends'];
  readonly onToggle: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function FollowStar({
  runnerSlug,
  runnerName,
  isFollowing,
  sends,
  onToggle,
}: FollowStarProps) {
  const { t } = useTranslation();
  const isSaving = useIsSending(sends, { runnerSlug });
  return (
    <button
      type="button"
      className={clsx(STAR_CLASS, STAR_TONE_CLASS[isFollowing ? 'followed' : 'not-followed'])}
      aria-pressed={isFollowing}
      aria-label={t(selectLabel(isFollowing, 'follow.stop', 'follow.start'), { name: runnerName })}
      disabled={isSaving}
      onClick={onToggle}
    >
      <Icon name="star" isFilled={isFollowing} />
    </button>
  );
}
