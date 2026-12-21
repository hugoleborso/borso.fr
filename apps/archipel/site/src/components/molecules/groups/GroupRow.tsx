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
        className="bg-parchment border-parchment-edge rounded-panel shadow-panel flex min-h-18 w-full items-center gap-2 border-[1.5px] px-3 py-2 text-left"
        aria-label={t('list.open', { name: group.name })}
        onClick={onOpen}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-display truncate text-lg">{group.name}</span>
          <span className="text-ink-soft flex items-center gap-1 text-sm">
            <Swords aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">
              {moment === null
                ? t('list.games', { count: group.gamesPlayed })
                : t('list.gamesAndMoment', { count: group.gamesPlayed, moment })}
            </span>
          </span>
          {group.liveGame === null ? null : (
            <span className="text-yes flex items-center gap-1 text-sm">
              <Radio aria-hidden="true" className="size-4 shrink-0" />
              {t(LIVE_GAME_KEY[group.liveGame.status])}
            </span>
          )}
        </span>
        <SeatStack
          seats={group.members.map((member) => ({
            key: member.playerId,
            nickname: member.nickname,
            colour: member.colour,
            isBot: false,
          }))}
        />
        <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
      </button>
    </li>
  );
}
