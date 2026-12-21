import { clsx } from 'clsx';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { PaperButton } from '@site/components/atoms/history/PaperButton';
import { PaperCard } from '@site/components/atoms/history/PaperCard';
import { GroupGameItem } from '@site/components/molecules/groups/GroupGameItem';
import { LeaderboardItem } from '@site/components/molecules/groups/LeaderboardItem';
import { ScreenHeader } from '@site/components/molecules/history/ScreenHeader';
import { SegmentedTabs } from '@site/components/atoms/history/SegmentedTabs';
import { useGroup, useLeaderboard, useStartGroupGame } from '@site/lib/groups/groups.queries';
import { formatAverage, formatShare } from '@site/lib/history/history-format.utils';
import { useMomentLabel } from '@site/lib/history/moment-label.hook';
import { composeInvitationLink } from '@site/lib/invitation.core';
import { selectShareOutcomeLabelKey, type ShareOutcome } from '@site/lib/game-labels.core';
import { shareLink } from '@site/lib/share.adapter';
import { Radio, Repeat, RotateCcw, Send, Trophy, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LIVE_GAME_KEY } from '@site/lib/groups/group-keys.core';
import type { GroupTab } from './group-view.core';
import { GroupMembersPanel } from './GroupMembersPanel';

interface GroupScreenProps {
  readonly groupId: string;
  readonly onBack: () => void;
  readonly onOpenGame: (code: string) => void;
  readonly onOpenSummary: (code: string) => void;
  readonly onOpenReplay: (code: string) => void;
  readonly onLeft: () => void;
}

const RECENT_GAME_COUNT = 3;

// @FollowsBlueprint organism-query-owning
export function GroupScreen({
  groupId,
  onBack,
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
  const [tab, setTab] = useState<GroupTab>('leaderboard');
  const [isShowingMembers, setIsShowingMembers] = useState(false);
  const games = leaderboard.data?.games ?? [];
  const isLeaderboard = tab === 'leaderboard';
  const shownGames = isLeaderboard ? games.slice(0, RECENT_GAME_COUNT) : games;
  const isLeaderboardEmpty = leaderboard.isSuccess && games.length === 0;
  const liveGame = group.data?.liveGame ?? null;
  const invite = async () => {
    if (liveGame === null) {
      start.mutate(undefined, { onSuccess: (answer) => onOpenGame(answer.code) });
      return;
    }
    const url = composeInvitationLink(window.location.origin, liveGame.code);
    setShared(await shareLink({ title: translateLobby('share.title'), url }));
  };
  return (
    <main className="bg-parchment text-ink pt-safe pb-safe flex min-h-svh flex-col gap-2 px-2">
      <ScreenHeader
        title={group.data?.name ?? t('group.title')}
        backLabel={t('back')}
        onBack={onBack}
        action={
          <PaperButton
            label={t('invite.open')}
            onClick={() => setIsShowingMembers(!isShowingMembers)}
          >
            <UserPlus aria-hidden="true" className="size-5" />
          </PaperButton>
        }
      />
      {isShowingMembers && group.data !== undefined ? (
        <>
          <PaperButton
            label={liveGame === null ? t('invite.start') : t('invite.share')}
            width="wide"
            tone="go"
            isBusy={start.isPending}
            onClick={() => void invite()}
          >
            <Send aria-hidden="true" className="size-5" />
            {liveGame === null ? t('invite.start') : t('invite.share')}
          </PaperButton>
          {shared === null ? null : (
            <p className="text-ink-soft text-center text-sm" role="status">
              {translateLobby(selectShareOutcomeLabelKey(shared))}
            </p>
          )}
          <GroupMembersPanel groupId={groupId} members={group.data.members} onLeft={onLeft} />
        </>
      ) : null}
      {group.isError || leaderboard.isError ? (
        <div role="alert" className="flex flex-col items-center gap-2 py-8 text-center">
          <p>{t('group.failed')}</p>
          <PaperButton
            label={t('retry')}
            width="wide"
            onClick={() => {
              void group.refetch();
              void leaderboard.refetch();
            }}
          >
            {t('retry')}
          </PaperButton>
        </div>
      ) : null}
      {liveGame === null ? null : (
        <button
          type="button"
          className="bg-gold-light border-gold-deep rounded-panel flex min-h-12 items-center gap-2 border-[1.5px] px-3 text-left"
          onClick={() => onOpenGame(liveGame.code)}
        >
          <Radio aria-hidden="true" className="text-yes size-5 shrink-0" />
          <span className="font-display flex-1">{t(LIVE_GAME_KEY[liveGame.status])}</span>
          <span className="font-display text-yes">{t('live.join')}</span>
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
        <PaperCard>
          {leaderboard.data.rows.length === 0 ? (
            <p className="text-ink-soft py-4 text-center">{t('board.empty')}</p>
          ) : (
            <ol className="flex flex-col gap-1.5" aria-label={t('group.leaderboard')}>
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
        </PaperCard>
      ) : null}
      {shownGames.length > 0 ? (
        <>
          <h2 className="font-display text-ink-soft text-sm">
            {isLeaderboard ? t('games.recent') : t('games.all')}
          </h2>
          <ul className="flex flex-col gap-1.5">
            {shownGames.map((game) => (
              <GroupGameItem
                key={game.code}
                game={game}
                moment={game.finishedAt === null ? game.code : labelMoment(game.finishedAt)}
                onOpen={() => onOpenSummary(game.code)}
                onReplay={() => onOpenReplay(game.code)}
              />
            ))}
          </ul>
        </>
      ) : null}
      {!isLeaderboard && isLeaderboardEmpty ? (
        <p className="text-ink-soft py-4 text-center">{t('games.empty')}</p>
      ) : null}
      {start.isError ? (
        <p role="alert" className="text-center text-sm">
          {t('start.failed')}
        </p>
      ) : null}
      <div className="mt-auto pt-2 pb-2">
        <button
          type="button"
          disabled={start.isPending || group.data === undefined}
          aria-busy={start.isPending}
          className={clsx(
            RAISED_BUTTON_CLASS_BY_TONE.go,
            'rounded-panel flex h-14 w-full items-center justify-center gap-2 text-lg',
          )}
          onClick={() =>
            start.mutate(undefined, { onSuccess: (answer) => onOpenGame(answer.code) })
          }
        >
          <Repeat aria-hidden="true" className="size-5" />
          {t('start.again')}
        </button>
      </div>
    </main>
  );
}
