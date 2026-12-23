import { LIVE_GAME_KEY } from '@site/lib/groups/group-keys.core';
import { SeatStack } from '@site/components/molecules/history/SeatStack';
import type { GroupSummary } from '@site/lib/groups/groups.queries';
import { ChevronRight, Radio, Swords } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface GroupRowProps {
  readonly group: GroupSummary;
  readonly moment: string | null;
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function GroupRow({ group, moment, onOpen }: GroupRowProps) {
  const { t } = useTranslation('groups');
  return (
    <li>
      <button
        type="button"
        className="bg-parchment border-parchment-edge rounded-panel shadow-panel flex min-h-19 w-full items-center gap-2.5 border-[1.5px] px-3 text-left"
        aria-label={t('list.open', { name: group.name })}
        onClick={onOpen}
      >
        <span className="flex min-w-0 flex-col gap-1">
          <span className="font-display line-clamp-2 text-base leading-[26px] wrap-anywhere">
            {group.name}
          </span>
          <span className="text-ink-soft flex items-center gap-1.5">
            <Swords aria-hidden="true" className="size-[15px] shrink-0" />
            <span className="font-display truncate text-xs leading-5">
              {moment === null
                ? t('list.games', { count: group.gamesPlayed })
                : t('list.gamesAndMoment', { count: group.gamesPlayed, moment })}
            </span>
          </span>
          {group.liveGame === null ? null : (
            <span className="text-yes-ink flex items-center gap-1 text-xs leading-[18px]">
              <Radio aria-hidden="true" className="size-4 shrink-0" />
              {t(LIVE_GAME_KEY[group.liveGame.status])}
            </span>
          )}
        </span>
        <span className="flex min-w-12 flex-1">
          <SeatStack
            seats={group.members.map((member) => ({
              key: member.playerId,
              nickname: member.nickname,
              colour: member.colour,
              isBot: false,
            }))}
          />
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
      </button>
    </li>
  );
}
