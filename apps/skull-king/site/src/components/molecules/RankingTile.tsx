import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatSignedPoints, selectPointsTone, type Standing } from '@site/lib/game-scores.core';
import { Glyph } from '../atoms/Glyph';
import { NamedMark } from '../atoms/NamedMark';
import { PointsText } from '../atoms/PointsText';

export interface RankingTileProps {
  readonly standing: Standing;
  readonly isLeader: boolean;
  readonly isWinner: boolean;
  readonly isMine: boolean;
  readonly claimLabel: string | null;
  readonly onClaim: () => void;
}

// @FollowsBlueprint molecule-presentational
export function RankingTile({
  standing,
  isLeader,
  isWinner,
  isMine,
  claimLabel,
  onClaim,
}: RankingTileProps) {
  const { t } = useTranslation();
  const winnerLabel = isWinner ? t('scores.winner') : null;
  const { player, total, lastDelta } = standing;
  return (
    <li
      aria-label={[player.name, String(total), winnerLabel]
        .filter((part) => part !== null)
        .join(', ')}
      className={clsx(
        'relative flex flex-col items-center gap-1 rounded-tile px-1 py-3 panel short:gap-0.5 short:py-1.5',
        isLeader && 'ring-2 ring-inset ring-accent',
      )}
    >
      {isWinner ? (
        <Glyph
          name="crown"
          className="absolute top-1 right-1 z-1 size-5 rounded-chip bg-surface text-accent"
        />
      ) : null}
      {claimLabel === null ? (
        <NamedMark
          avatar={player.avatar}
          color={player.color}
          name={player.name}
          size="medium"
          layout="under"
          nameStyle="caption"
          emphasis={isMine ? 'ringed' : 'plain'}
        />
      ) : (
        <button
          type="button"
          aria-label={claimLabel}
          onClick={onClaim}
          className="flex max-w-full cursor-pointer justify-center"
        >
          <NamedMark
            avatar={player.avatar}
            color={player.color}
            name={player.name}
            size="medium"
            layout="under"
            nameStyle="caption"
          />
        </button>
      )}
      <span className="text-2xl font-extrabold tabular-nums">{total}</span>
      {lastDelta === null ? null : (
        <PointsText
          text={formatSignedPoints(lastDelta)}
          tone={selectPointsTone(lastDelta)}
          size="small"
        />
      )}
    </li>
  );
}
