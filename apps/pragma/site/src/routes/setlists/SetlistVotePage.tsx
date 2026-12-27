import { proposeClosing } from '@domain/setlist-tally.core';
import { DEFAULT_TARGET_SONG_COUNT } from '@domain/setlist-vote.core';
/** @Feature setlist-voting */

import { indexRows } from '../../lib/found-row.utils';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { followSaving } from '../../lib/saving-follow-up.setup';
import { useReturnTo } from '../../components/molecules/step-back.hook';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { composeClassName } from '../../components/atoms/class-name.utils';
import { IconButton } from '../../components/atoms/IconButton';
import { PageHeader } from '../../components/molecules/PageHeader';
import { TargetSongCountField } from '../../components/molecules/TargetSongCountField';
import { DeckProgressBar } from '../../components/molecules/DeckProgressBar';
import { VoteBudgetBar } from '../../components/molecules/VoteBudgetBar';
import { SectionTabs } from '../../components/molecules/SectionTabs';
import { VoteCatalog } from '../../components/organisms/VoteCatalog';
import { VoteClosePanel } from '../../components/organisms/VoteClosePanel';
import { VoteDeck } from '../../components/organisms/VoteDeck';
import { VoteTally } from '../../components/organisms/VoteTally';
import { useMembersList } from '../../lib/queries/members.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { useSetlistBreaks } from '../../lib/queries/setlist-breaks.queries';
import { useSetlistEntries } from '../../lib/queries/setlist-entries.queries';
import { useSetlist } from '../../lib/queries/setlists.queries';
import { describeItemsSeen, type ItemSeen } from '../../lib/queries/setlists.utils';
import { useSongsList } from '../../lib/queries/songs.queries';
import {
  useCloseVote,
  useScoreSong,
  useSetVoteStatus,
  useVoteBoard,
} from '../../lib/queries/voting.queries';
import { readMemberPoints } from '../../lib/queries/voting.utils';
import {
  DEFAULT_VOTE_PANEL,
  isBallotShown,
  isTallyShown,
  isVotingPageState,
  selectCloseIntent,
  selectVoteHeaderAction,
  projectPointsBySongId,
  selectVotePageState,
  type VotePanel,
} from './setlist-vote.core';
import { DEFAULT_VOTE_MODE, isDeckMode, selectShuffledDeck, type VoteMode } from './vote-deck.core';
import { selectSetlistDisplayName } from '@domain/setlist-name.core';
import { ReadStatus } from '../../components/molecules/ReadStatus';
import { selectReadOutcome } from '../../lib/read-outcome.utils';

const NO_ITEM: readonly ItemSeen[] = [];
const LOADING_CLASS = 'px-4 sm:px-9';

interface TypedTarget {
  readonly count: number;
  readonly seen: number | null;
}

// @FollowsBlueprint organism-query-owning
export function SetlistVotePage(): JSX.Element {
  const { t } = useTranslation();
  const { setlistId = '' } = useParams<{ setlistId: string }>();
  const returnTo = useReturnTo();
  const signedInMember = useSignedInMember();
  const memberId = signedInMember.data?.memberId ?? '';
  const board = useVoteBoard(setlistId);
  const setlist = useSetlist(setlistId);
  const songs = useSongsList();
  const heldSongs = useSetlistEntries(setlistId);
  const heldBreaks = useSetlistBreaks(setlistId);
  const members = useMembersList();
  const scoreSong = useScoreSong(setlistId);
  const setVoteStatus = useSetVoteStatus(setlistId);
  const closeVote = useCloseVote(setlistId);
  const [isClosingOpen, setIsClosingOpen] = useState<boolean>(false);
  const [itemsRefused, setItemsRefused] = useState<readonly ItemSeen[]>(NO_ITEM);
  const [wasRefused, setWasRefused] = useState<boolean>(false);
  const [typedTarget, setTypedTarget] = useState<TypedTarget | null>(null);
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [voteMode, setVoteMode] = useState<VoteMode>(DEFAULT_VOTE_MODE);
  const [votePanel, setVotePanel] = useState<VotePanel>(DEFAULT_VOTE_PANEL);
  const [deckSeed] = useState<string>(() => crypto.randomUUID());

  const isVoting = isVotingPageState(
    board.data?.status ?? 'locked',
    isClosingOpen,
    board.data !== undefined,
  );
  const pageState = selectVotePageState({
    hasBoard: board.data !== undefined,
    status: board.data?.status ?? 'locked',
    isClosingOpen,
  });

  const targetSongCount =
    typedTarget?.count ?? board.data?.targetSongCount ?? DEFAULT_TARGET_SONG_COUNT;
  const isDeck = isDeckMode(voteMode);
  const isBallotVisible = isBallotShown(isVoting, votePanel) && signedInMember.data !== undefined;
  const isTallyVisible = isTallyShown(pageState, votePanel);
  const namesOutcome = selectReadOutcome([songs]);
  const closingOutcome = selectReadOutcome([songs, heldSongs, heldBreaks]);
  const isShowingClosing = pageState === 'closing';
  const itemsHeld =
    heldSongs.data === undefined || heldBreaks.data === undefined
      ? null
      : describeItemsSeen(setlistId, { ...heldSongs.data, ...heldBreaks.data });
  const songList = songs.data?.songs ?? [];
  const deckSongs = selectShuffledDeck(songList, deckSeed);
  const boardData = board.data;
  const songsById = indexRows(songs.data?.songs);
  const membersById = indexRows(members.data?.members);
  const pointsBySongId = projectPointsBySongId(songList, (songId) =>
    boardData === undefined ? 0 : readMemberPoints(boardData, memberId, songId),
  );
  const isCardAlone = isBallotVisible && isDeck;
  const ballot = {
    lastScoredAt: board.data?.lastScoredAt ?? null,
    remainingPoints: board.data?.budget.remaining ?? 0,
    pointsBySongId,
    onExhausted: () => setWasRefused(true),
    onScore: (songId: string, points: number) => {
      setWasRefused(false);
      scoreSong.mutate({ songId, points });
    },
  };
  const targetStored = setlist.data?.setlist.targetSongCount ?? null;
  const targetTyped = typedTarget?.count ?? null;
  const voteSeen = {
    status: board.data?.status ?? 'locked',
    targetSongCount: typedTarget === null ? targetStored : typedTarget.seen,
  };
  const openWithTarget = (): void => {
    setVoteStatus.mutate({ status: 'voting', targetSongCount: targetTyped, seen: voteSeen });
    setTypedTarget(null);
  };
  const closeOrReview = {
    'review-proposal': () => setIsClosingOpen(true),
    'lock-unchanged': () => {
      const locking = {
        status: 'locked',
        targetSongCount: targetTyped,
        seen: voteSeen,
      } as const;
      followSaving(setVoteStatus.mutateAsync(locking), {
        onSaved: () => returnTo(`/setlists/${setlistId}`),
        onError: () => setTypedTarget((current) => current ?? typedTarget),
      });
      setTypedTarget(null);
    },
  } as const;

  const closeVoteButton = (
    <Button
      icon="check"
      type="button"
      variant="primary"
      onClick={() => closeOrReview[selectCloseIntent(board.data?.tallies.length ?? 0)]()}
    >
      {t('voting.openClosing')}
    </Button>
  );
  const openVoteButton = (
    <Button icon="vote" type="button" variant="primary" onClick={openWithTarget}>
      {t('voting.openVote')}
    </Button>
  );
  const stripActionByKind = {
    'back-to-vote': null,
    'close-vote': closeVoteButton,
    'open-vote': openVoteButton,
  } as const;
  const headerExtraByKind = {
    'back-to-vote': (
      <IconButton
        icon="close"
        label={t('voting.backToVote')}
        className="low-phone-with-strip:-my-2"
        onClick={() => setIsClosingOpen(false)}
      />
    ),
    'close-vote': null,
    'open-vote': null,
  } as const;
  const headerAction = selectVoteHeaderAction(pageState);
  const stripAction = board.data === undefined ? null : stripActionByKind[headerAction];
  const displayedName =
    setlist.data === undefined
      ? t('setlist.title')
      : selectSetlistDisplayName(setlist.data.setlist.name, t('voting.untitled'));

  return (
    <section
      data-fits-screen={isCardAlone ? true : undefined}
      className={composeClassName(
        'flex flex-col gap-4 low-phone:gap-2',
        isCardAlone
          ? 'min-h-0 flex-1 short-screen:gap-2 low-phone:gap-1 low-phone-with-strip:gap-0'
          : 'pb-8',
      )}
    >
      <PageHeader
        className="mx-0 mb-0 low-phone-with-strip:pb-0 sm:mx-0 sm:mb-0 lg:mx-0 lg:mt-0 lg:mb-0"
        isTightOnLowPhone
        back={{ to: `/setlists/${setlistId}`, label: displayedName }}
        title={t('voting.pageTitle')}
        actions={headerExtraByKind[headerAction]}
      >
        <div className="flex flex-col gap-2 low-phone:gap-0.5 low-phone-with-strip:gap-0">
          {isVoting ? (
            <SectionTabs
              label={t('voting.panelLabel')}
              tabs={[
                { value: 'ballot', label: t('voting.panelBallot'), icon: 'vote' },
                { value: 'results', label: t('voting.panelResults'), icon: 'chart' },
              ]}
              value={votePanel}
              onChange={setVotePanel}
            />
          ) : null}
          {isBallotVisible ? (
            <>
              <VoteBudgetBar
                total={board.data?.budget.total ?? 0}
                remaining={board.data?.budget.remaining ?? 0}
                isExhausted={wasRefused}
              />
              <SectionTabs
                label={t('voting.modeLabel')}
                tabs={[
                  { value: 'list', label: t('voting.modeList'), icon: 'catalog' },
                  { value: 'deck', label: t('voting.modeDeck'), icon: 'vote' },
                ]}
                value={voteMode}
                onChange={setVoteMode}
              />
            </>
          ) : null}
          {isTallyVisible && board.data !== undefined ? (
            <TargetSongCountField
              value={targetSongCount}
              onChange={(count) => setTypedTarget({ count, seen: voteSeen.targetSongCount })}
              onCommit={openWithTarget}
              isVoting={isVoting}
            />
          ) : null}
        </div>
      </PageHeader>

      {isShowingClosing && board.data !== undefined ? (
        <div className={closingOutcome === 'loading' ? LOADING_CLASS : undefined}>
          <ReadStatus outcome={closingOutcome}>
            {itemsHeld === null ? null : (
              <VoteClosePanel
                proposal={proposeClosing(board.data.tallies, board.data.targetSongCount)}
                tallies={board.data.tallies}
                songsById={songsById}
                addableSongs={songList}
                targetSongCount={board.data.targetSongCount}
                itemsHeld={itemsHeld}
                itemsRefused={itemsRefused}
                isClosing={closeVote.isPending}
                onCancel={() => setIsClosingOpen(false)}
                onClose={(closing) => {
                  followSaving(closeVote.mutateAsync(closing), {
                    onSaved: () => returnTo(`/setlists/${setlistId}`),
                    onError: () => {
                      setItemsRefused(closing.itemsSeen);
                      setIsClosingOpen(false);
                    },
                  });
                }}
              />
            )}
          </ReadStatus>
        </div>
      ) : null}

      {isBallotVisible && isDeck && songs.data !== undefined ? (
        <>
          <DeckProgressBar deckLength={deckSongs.length} cardIndex={cardIndex} />
          <div className="grow px-4 sm:px-9">
            <VoteDeck
              songs={deckSongs}
              cardIndex={cardIndex}
              onAdvance={setCardIndex}
              {...ballot}
            />
          </div>
        </>
      ) : null}
      {isBallotVisible && !isDeck && songs.data !== undefined ? (
        <VoteCatalog songs={songList} {...ballot} />
      ) : null}

      {isTallyVisible && board.data !== undefined ? (
        <div className={namesOutcome === 'loading' ? LOADING_CLASS : undefined}>
          <ReadStatus outcome={namesOutcome}>
            <VoteTally
              tallies={board.data.tallies}
              songsById={songsById}
              membersById={membersById}
            />
          </ReadStatus>
        </div>
      ) : null}
      {stripAction === null ? null : <BottomActions>{stripAction}</BottomActions>}
    </section>
  );
}
