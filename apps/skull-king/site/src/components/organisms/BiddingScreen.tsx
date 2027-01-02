import { useTranslation } from 'react-i18next';
import { UNWRITTEN_ENTRY } from '@domain/scoring.core';
import { isEveryBidPlaced, ROUND_COUNT, selectCardCount } from '@domain/round.core';
import { selectBidStepEdit, selectCountSteps, stepBid } from '@site/lib/count-stepper.core';
import { selectEntry, selectRound, sumBids } from '@site/lib/game-scores.core';
import type { GameView } from '@site/lib/game-view.core';
import {
  type PhaseMove,
  useReadLatestEntry,
  useWriteRefusal,
  useWriteEntry,
} from '@site/lib/queries/game.queries';
import { readRejectionCode } from '@site/lib/rejection-code.core';
import clsx from 'clsx';
import { Button } from '../atoms/Button';
import { ErrorNote } from '../atoms/ErrorNote';
import { Glyph } from '../atoms/Glyph';
import { NamedMark } from '../atoms/NamedMark';
import { ProgressBar } from '../atoms/ProgressBar';
import { ScreenHeader } from '../atoms/ScreenHeader';
import { ScrollList } from '../atoms/ScrollList';
import { CountStepper } from '../molecules/CountStepper';

export interface BiddingScreenProps {
  readonly game: GameView;
  readonly moveFailure: Error | null;
  readonly onMovePhase: (move: PhaseMove) => void;
  readonly onScores: () => void;
}

// @FollowsBlueprint organism-query-owning
export function BiddingScreen({ game, moveFailure, onMovePhase, onScores }: BiddingScreenProps) {
  const { t } = useTranslation();
  const writeEntry = useWriteEntry(game.joinCode);
  const readLatestEntry = useReadLatestEntry(game.joinCode);
  const refusal = useWriteRefusal(game.joinCode);
  const roundNumber = game.currentRound;
  const round = selectRound(game, roundNumber);
  const cardCount =
    round?.cardCount ?? selectCardCount(roundNumber, game.players.length, game.hasExpansion);
  const bidSum = round === null ? 0 : sumBids(round);
  const canPlay = round !== null && isEveryBidPlaced(round.entries);

  return (
    <div className="mx-auto flex h-svh w-full max-w-lg flex-col">
      <header className="flex flex-col gap-3.5 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5">
        <ScreenHeader title={t('common.round', { number: roundNumber })}>
          <Button variant="surface" aria-label={t('common.scores')} onClick={onScores}>
            <Glyph name="chart" className="size-5" />
          </Button>
        </ScreenHeader>
        <ProgressBar
          current={roundNumber}
          total={ROUND_COUNT}
          label={t('common.roundProgress', { number: roundNumber, total: ROUND_COUNT })}
        />
      </header>

      <ScrollList className="flex flex-1 flex-col gap-2 px-4 py-1.25">
        {game.players.map((player) => {
          const entry = round === null ? null : selectEntry(round, player.id);
          const bid = entry?.bid ?? null;
          return (
            <li key={player.id} className="flex items-center gap-2">
              <NamedMark
                avatar={player.avatar}
                color={player.color}
                name={player.name}
                size="large"
                layout="beside"
                nameStyle="label"
                emphasis={bid === null ? 'ringed' : 'plain'}
              />
              <CountStepper
                label={t('bidding.bidOf', { name: player.name })}
                count={bid}
                steps={selectCountSteps((direction) => stepBid(bid, direction, cardCount))}
                onStep={(direction) => {
                  const latest = readLatestEntry(roundNumber, player.id) ??
                    entry ?? { playerId: player.id, ...UNWRITTEN_ENTRY };
                  writeEntry.mutate({
                    roundNumber,
                    playerId: player.id,
                    edit: selectBidStepEdit(latest, direction, cardCount),
                  });
                }}
              />
            </li>
          );
        })}
      </ScrollList>

      <footer className="flex flex-col gap-3 px-4 pt-3 border-t border-outline pb-[max(1.5rem,env(safe-area-inset-bottom))] bg-planks">
        <ErrorNote
          code={readRejectionCode(refusal.failure ?? moveFailure)}
          refused={refusal.refused}
        />
        <div className="flex items-center gap-3">
          <span
            aria-label={t('bidding.bidSum', { count: bidSum, total: cardCount })}
            className={clsx(
              'min-w-18 text-3xl font-extrabold tabular-nums',
              bidSum === cardCount ? 'text-made' : 'text-text',
            )}
          >
            {bidSum}
            <span className="text-base text-muted-2"> / {cardCount}</span>
          </span>
          <Button
            variant="primary"
            aria-label={canPlay ? t('bidding.play') : t('bidding.playBlocked')}
            disabled={!canPlay}
            className="flex-1"
            onClick={() => {
              onMovePhase({ round: roundNumber, phase: 'scoring' });
            }}
          >
            <Glyph name="play" className="size-6" />
          </Button>
        </div>
      </footer>
    </div>
  );
}
