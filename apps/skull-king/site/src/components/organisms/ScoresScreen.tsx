import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  selectLeaderIds,
  selectRound,
  selectScoredRounds,
  selectStandings,
  selectWinnerIds,
} from '@site/lib/game-scores.core';
import type { GameView } from '@site/lib/game-view.core';
import { canClaimSeat, isMySeat } from '@site/lib/my-games.core';
import { useClaimSeat, useMe } from '@site/lib/queries/account.queries';
import { useRematch, useWriteRefusal } from '@site/lib/queries/game.queries';
import { readRejectionCode } from '@site/lib/rejection-code.core';
import { hasUnbalancedClosedRound } from '@site/lib/round-results.core';
import { Button } from '../atoms/Button';
import { ErrorNote } from '../atoms/ErrorNote';
import { Glyph } from '../atoms/Glyph';
import { ScreenHeader } from '../atoms/ScreenHeader';
import { ScrollList } from '../atoms/ScrollList';
import { SectionTabs } from '../atoms/SectionTabs';
import { RankingTile } from '../molecules/RankingTile';
import { ScoreGrid } from '../molecules/ScoreGrid';
import { ShareButton } from '../molecules/ShareButton';
import { focusWhenPainted } from '../../lib/focus-when-painted.adapter';
import { scoreCellKey } from '../../lib/score-cell-key.core';
import { EntryCorrectionSheet } from './EntryCorrectionSheet';

export interface ScoresScreenProps {
  readonly game: GameView;
  readonly moveFailure: Error | null;
  readonly onContinue: () => void;
  readonly onRematch: (joinCode: string) => void;
}

type ScoresTab = 'ranking' | 'rounds';

interface OpenCell {
  readonly roundNumber: number;
  readonly playerId: string;
}

// @FollowsBlueprint organism-query-owning
export function ScoresScreen({ game, moveFailure, onContinue, onRematch }: ScoresScreenProps) {
  const { t } = useTranslation();
  const rematch = useRematch(game.joinCode);
  const claimSeat = useClaimSeat(game.joinCode);
  const refusal = useWriteRefusal(game.joinCode);
  const accountId = useMe().data?.id ?? null;
  const isClaimable = canClaimSeat(game, accountId);
  const [tab, setTab] = useState<ScoresTab>('ranking');
  const [openCell, setOpenCell] = useState<OpenCell | null>(null);
  const standings = selectStandings(game);
  const leaderIds = selectLeaderIds(standings);
  const winnerIds = selectWinnerIds(game, leaderIds);
  const isRankingShown = tab === 'ranking';
  const isFinished = game.phase === 'finished';
  const isBlocked = hasUnbalancedClosedRound(game);
  const openRound = openCell === null ? null : selectRound(game, openCell.roundNumber);
  const openPlayer = game.players.find((player) => player.id === openCell?.playerId);

  return (
    <div className="mx-auto flex h-svh w-full max-w-lg flex-col">
      <header className="px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 short:pt-[max(0.5rem,env(safe-area-inset-top))] short:pb-0.5">
        <ScreenHeader title={t('common.scores')}>
          <ShareButton joinCode={game.joinCode} variant="surface" />
        </ScreenHeader>
      </header>

      <div className="px-4">
        <SectionTabs
          label={t('common.scores')}
          tabs={[
            { id: 'ranking', label: t('scores.ranking') },
            {
              id: 'rounds',
              label: t('scores.rounds'),
              alert: isBlocked ? t('scores.unbalanced') : null,
            },
          ]}
          selectedId={tab}
          onSelect={setTab}
        />
      </div>

      {isRankingShown ? (
        <div
          role="tabpanel"
          aria-label={t('scores.ranking')}
          className="flex min-h-0 flex-1 flex-col pt-3"
        >
          <ScrollList
            isOrdered
            className="grid grid-cols-4 content-start gap-2 px-4 pb-4 short:pb-2"
          >
            {standings.map((standing) => (
              <RankingTile
                key={standing.player.id}
                standing={standing}
                isLeader={leaderIds.includes(standing.player.id)}
                isWinner={winnerIds.includes(standing.player.id)}
                isMine={isMySeat(standing.player, accountId)}
                claimLabel={isClaimable ? t('account.claimSeat') : null}
                onClaim={() => {
                  if (accountId === null) return;
                  claimSeat.mutate({ playerId: standing.player.id, accountId });
                }}
              />
            ))}
          </ScrollList>
        </div>
      ) : (
        <div
          role="tabpanel"
          aria-label={t('scores.rounds')}
          className="flex min-h-28 flex-1 flex-col pt-3 pb-2 sm:px-4"
        >
          <ScoreGrid
            players={game.players}
            rounds={selectScoredRounds(game)}
            onOpenCell={(roundNumber, playerId) => {
              refusal.forget();
              setOpenCell({ roundNumber, playerId });
            }}
          />
        </div>
      )}

      <footer className="flex flex-col gap-3 px-4 pt-3 border-t border-outline pb-[max(1.5rem,env(safe-area-inset-bottom))] bg-planks short:gap-2 short:pt-2 short:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <ErrorNote
          code={readRejectionCode(
            refusal.failure ?? rematch.error ?? claimSeat.error ?? moveFailure,
          )}
          refused={refusal.refused}
        />
        {isFinished ? (
          <Button
            variant="primary"
            className="w-full"
            disabled={rematch.isPending}
            onClick={() => {
              refusal.forget();
              rematch.mutate(undefined, {
                onSuccess: (next) => {
                  onRematch(next.joinCode);
                },
              });
            }}
          >
            <Glyph name="replay" className="size-6" />
            {t('scores.rematch')}
          </Button>
        ) : (
          <Button
            variant="primary"
            className="w-full"
            disabled={isBlocked}
            aria-label={isBlocked ? t('scores.continueBlocked') : undefined}
            onClick={onContinue}
          >
            <Glyph name="play" />
            {t('common.round', { number: game.currentRound })}
          </Button>
        )}
      </footer>

      {openRound === null || openPlayer === undefined ? null : (
        <EntryCorrectionSheet
          joinCode={game.joinCode}
          round={openRound}
          hasExpansion={game.hasExpansion}
          player={openPlayer}
          onClose={() => {
            setOpenCell(null);
            focusWhenPainted(
              `[data-score-cell="${CSS.escape(scoreCellKey(openRound.number, openPlayer.id))}"]`,
            );
          }}
        />
      )}
    </div>
  );
}
