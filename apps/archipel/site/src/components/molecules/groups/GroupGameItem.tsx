import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import type { GroupGameResult } from '@site/lib/groups/groups.queries';
import { useSeatName } from '@site/lib/player-name.hook';
import { Crown, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface GroupGameItemProps {
  readonly game: GroupGameResult;
  readonly moment: string;
  readonly replayName: string;
  readonly onOpen: () => void;
  readonly onReplay: () => void;
}

// @FollowsBlueprint molecule-presentational
export function GroupGameItem({ game, moment, replayName, onOpen, onReplay }: GroupGameItemProps) {
  const { t } = useTranslation('groups');
  const nameSeat = useSeatName();
  return (
    <li className="bg-well rounded-panel flex h-12 shrink-0 items-center gap-2 pr-1 pl-2.5">
      <button
        type="button"
        className="focus-ring rounded-full min-h-11 min-w-0 flex-1 truncate text-left text-sm font-medium"
        onClick={onOpen}
      >
        {moment}
      </button>
      {game.winner === null ? null : (
        <span
          className="flex shrink-0 items-center gap-1"
          aria-label={t('games.winner', { name: nameSeat(game.winner) })}
        >
          <Crown aria-hidden="true" className="text-gold-deep size-4" />
          <SeatDisc nickname={game.winner.nickname} colour={game.winner.colour} size="small" />
        </span>
      )}
      <button
        type="button"
        aria-label={replayName}
        className="focus-ring rounded-full flex size-11 shrink-0 items-center justify-center"
        onClick={onReplay}
      >
        <Play aria-hidden="true" className="size-5" />
      </button>
    </li>
  );
}
