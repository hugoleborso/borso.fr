import { ActionRow } from '@site/components/atoms/ActionRow';
import { PageShell } from '@site/components/atoms/PageShell';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { TableButton } from '@site/components/atoms/TableButton';
import { TableCard } from '@site/components/atoms/TableCard';
import { GroupGameItem } from '@site/components/molecules/groups/GroupGameItem';
import { LeaderboardItem } from '@site/components/molecules/groups/LeaderboardItem';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { SegmentedTabs } from '@site/components/atoms/history/SegmentedTabs';
import { useGroup, useLeaderboard, useStartGroupGame } from '@site/lib/groups/groups.queries';
import { formatAverage, formatShare } from '@site/lib/history/history-format.utils';
import { useMomentLabel, useReplayGameName } from '@site/lib/history/moment-label.hook';
import { composeInvitationLink } from '@site/lib/invitation.core';
import { selectShareOutcomeLabelKey, type ShareOutcome } from '@site/lib/game-labels.core';
import { shareLink } from '@site/lib/share.adapter';
import { Link2Off, Lock, Radio, Repeat, RotateCcw, Send, Trophy, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LIVE_GAME_KEY,
  REFUSAL_MESSAGE_KEY,
  selectGroupRefusal,
} from '@site/lib/groups/group-keys.core';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { GroupTab } from './group-view.core';
import { GroupMembersPanel } from './GroupMembersPanel';

interface GroupScreenProps {
  readonly groupId: string;
  readonly onBack: () => void;
  readonly onHome: () => void;
  readonly onOpenGame: (code: string) => void;
  readonly onOpenSummary: (code: string) => void;
  readonly onOpenReplay: (code: string) => void;
  readonly onLeft: () => void;
}

// @FollowsBlueprint organism-query-owning
export function GroupScreen({
  groupId,
  onBack,
  onHome,
  onOpenGame,
  onOpenSummary,
  onOpenReplay,
  onLeft,
}: GroupScreenProps) {
  const { t, i18n } = useTranslation('groups');
  const { t: translateLobby } = useTranslation('lobby');
  const [shared, setShared] = useState<ShareOutcome | null>(null);
  const group = useGroup(groupId);
  const leaderboard = useLeaderboard(groupId);
  const start = useStartGroupGame(groupId);
  const labelMoment = useMomentLabel();
  const nameReplay = useReplayGameName();
  const [tab, setTab] = useState<GroupTab>('leaderboard');
  const [isShowingMembers, setIsShowingMembers] = useState(false);
  const games = leaderboard.data?.games ?? [];
  const isLeaderboard = tab === 'leaderboard';
  const isLeaderboardEmpty = leaderboard.isSuccess && games.length === 0;
  const liveGame = group.data?.liveGame ?? null;
  const refusal = selectGroupRefusal(group.error) ?? selectGroupRefusal(leaderboard.error);
  const invite = async () => {
    if (liveGame === null) {
      start.mutate(undefined, { onSuccess: (answer) => onOpenGame(answer.code) });
      return;
    }
    const url = composeInvitationLink(window.location.origin, liveGame.code);
    setShared(await shareLink({ title: translateLobby('share.title'), url }));
  };
  if (refusal !== null) {
    const RefusalIcon = refusal === 'not-found' ? Link2Off : Lock;
    return (
      <PageShell>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-2" role="alert">
          <RefusalIcon aria-hidden="true" className="text-ink-soft size-12" />
          <p className="font-display text-ink text-center text-lg text-balance">
            {t(REFUSAL_MESSAGE_KEY[refusal])}
          </p>
          <p className="text-ink-soft text-center text-balance">{t('refused.howToJoin')}</p>
        </div>
        <TableButton tone="primary" size="action" onPress={onHome}>
          <GameIcon concept="ui.home" size={22} />
          {t('refused.home')}
        </TableButton>
      </PageShell>
    );
  }
  const members = group.data?.members;
  const isMembersSheetOpen = isShowingMembers && members !== undefined;
  const startFailure = start.isError ? (
    <p role="alert" className="shrink-0 text-center text-sm">
      {t('start.failed')}
    </p>
  ) : null;
  return (
    <PageShell>
      <ScreenHeader
        title={group.data?.name ?? t('group.title')}
        backLabel={t('back')}
        onBack={onBack}
        aside={
          <TableButton
            tone="paper"
            size="square"
            label={t('invite.open')}
            onPress={() => setIsShowingMembers(true)}
          >
            <UserPlus aria-hidden="true" className="size-5" />
          </TableButton>
        }
      />
      {group.isError || leaderboard.isError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 py-8 text-center text-balance"
        >
          <p>{t('group.failed')}</p>
          <TableButton
            tone="paper"
            size="bar"
            onPress={() => {
              void group.refetch();
              void leaderboard.refetch();
            }}
          >
            {t('retry')}
          </TableButton>
        </div>
      ) : null}
      {liveGame === null ? null : (
        <button
          type="button"
          className="bg-gold-light border-gold-deep rounded-panel flex min-h-12 items-center gap-2 border-[1.5px] px-3 text-left"
          onClick={() => onOpenGame(liveGame.code)}
        >
          <Radio aria-hidden="true" className="text-yes size-5 shrink-0" />
          <span className="font-display text-row flex-1">{t(LIVE_GAME_KEY[liveGame.status])}</span>
          <span className="font-display text-yes-ink">{t('live.join')}</span>
        </button>
      )}
      <SegmentedTabs
        label={t('group.tabs')}
        selected={tab}
        onSelect={setTab}
        choices={[
          {
            value: 'leaderboard',
            label: t('group.leaderboard'),
            icon: <Trophy aria-hidden="true" className="size-4" />,
          },
          {
            value: 'games',
            label: t('group.games'),
            icon: <RotateCcw aria-hidden="true" className="size-4" />,
          },
        ]}
      />
      {isLeaderboard && leaderboard.data !== undefined ? (
        <TableCard isShrinkable>
          {leaderboard.data.rows.length === 0 ? (
            <p className="text-ink-soft py-4 text-center text-balance">{t('board.empty')}</p>
          ) : (
            <ol
              // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the tab, the ranking
              className="relative flex min-h-0 flex-col gap-1 overflow-y-auto"
              aria-label={t('group.leaderboard')}
            >
              {leaderboard.data.rows.map((row) => (
                <LeaderboardItem
                  key={row.playerId}
                  row={row}
                  winRate={formatShare(row.winRate, i18n.language)}
                  averagePoints={formatAverage(row.averagePoints, i18n.language)}
                />
              ))}
            </ol>
          )}
        </TableCard>
      ) : null}
      {!isLeaderboard && games.length > 0 ? (
        <>
          <h2 className="text-ink-soft text-label">{t('games.all')}</h2>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the tab, the games of the group
            className="relative flex min-h-0 flex-1 flex-col gap-[5px] overflow-y-auto"
          >
            {games.map((game) => (
              <GroupGameItem
                key={game.code}
                game={game}
                moment={game.finishedAt === null ? game.code : labelMoment(game.finishedAt)}
                replayName={
                  game.finishedAt === null
                    ? t('games.replayEarlier', { date: game.code })
                    : nameReplay(game.finishedAt)
                }
                onOpen={() => onOpenSummary(game.code)}
                onReplay={() => onOpenReplay(game.code)}
              />
            ))}
          </ul>
        </>
      ) : null}
      {!isLeaderboard && isLeaderboardEmpty ? (
        <p className="text-ink-soft py-4 text-center text-balance">{t('games.empty')}</p>
      ) : null}
      {isMembersSheetOpen ? null : startFailure}
      <ActionRow>
        <TableButton
          tone="primary"
          size="action"
          isDisabled={group.data === undefined}
          isBusy={start.isPending}
          onPress={() =>
            start.mutate(undefined, { onSuccess: (answer) => onOpenGame(answer.code) })
          }
        >
          <Repeat aria-hidden="true" className="size-[22px]" />
          {t('start.again')}
        </TableButton>
      </ActionRow>
      {isMembersSheetOpen ? (
        <SheetPanel
          dim="light"
          label={t('invite.open')}
          onDismiss={() => setIsShowingMembers(false)}
        >
          <TableButton
            tone="primary"
            size="action"
            className="shrink-0"
            label={liveGame === null ? t('invite.start') : t('invite.share')}
            isBusy={start.isPending}
            onPress={() => void invite()}
          >
            <Send aria-hidden="true" className="size-[22px]" />
            <span className="min-w-0 leading-5">
              {liveGame === null ? t('invite.start') : t('invite.share')}
            </span>
          </TableButton>
          {startFailure}
          {shared === null ? null : (
            <p className="text-ink-soft shrink-0 text-center text-sm" role="status">
              {translateLobby(selectShareOutcomeLabelKey(shared))}
            </p>
          )}
          <GroupMembersPanel groupId={groupId} members={members} onLeft={onLeft} />
        </SheetPanel>
      ) : null}
    </PageShell>
  );
}
