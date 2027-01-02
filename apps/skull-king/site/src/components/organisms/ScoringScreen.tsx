import { useTranslation } from 'react-i18next';
import { selectCardCount } from '@domain/round.core';
import { addBonus, removeBonus } from '@site/lib/bonus-count.core';
import { selectMissedTricksStepEdit } from '@site/lib/count-stepper.core';
import { selectNextBidAdjustment, stepRascalBet, withSeenCells } from '@site/lib/game-edits.core';
import { selectRound } from '@site/lib/game-scores.core';
import type { GameEntry, GameView } from '@site/lib/game-view.core';
import {
  type PhaseMove,
  useReadLatestEntry,
  useWriteRefusal,
  useWriteEntry,
  useWriteRound,
} from '@site/lib/queries/game.queries';
import { readRejectionCode } from '@site/lib/rejection-code.core';
import {
  isHarryLocked,
  isRascalLocked,
  selectClosingMove,
  selectMadeToggleEdit,
  selectRoundCheck,
  selectRoundEntries,
} from '@site/lib/round-results.core';
import { Button } from '../atoms/Button';
import { ErrorNote } from '../atoms/ErrorNote';
import { Glyph } from '../atoms/Glyph';
import { ScreenHeader } from '../atoms/ScreenHeader';
import { ScrollList } from '../atoms/ScrollList';
import { TrickTally } from '../atoms/TrickTally';
import { DiscardToggles } from '../molecules/DiscardToggles';
import { ResultCard } from './ResultCard';

export interface ScoringScreenProps {
  readonly game: GameView;
  readonly moveFailure: Error | null;
  readonly onMovePhase: (move: PhaseMove) => void;
  readonly onScores: () => void;
  readonly onRoundClosed: () => void;
}

// @FollowsBlueprint organism-query-owning
export function ScoringScreen({
  game,
  moveFailure,
  onMovePhase,
  onScores,
  onRoundClosed,
}: ScoringScreenProps) {
  const { t } = useTranslation();
  const writeEntry = useWriteEntry(game.joinCode);
  const writeRound = useWriteRound(game.joinCode);
  const readLatestEntry = useReadLatestEntry(game.joinCode);
  const refusal = useWriteRefusal(game.joinCode);

  const roundNumber = game.currentRound;
  const round = selectRound(game, roundNumber) ?? {
    number: roundNumber,
    cardCount: selectCardCount(roundNumber, game.players.length, game.hasExpansion),
    isKrakenPlayed: false,
    isWhiteWhaleDiscard: false,
    entries: [],
  };
  const roundEntries = selectRoundEntries(
    round,
    game.players.map((player) => player.id),
  );
  const readLatest = (playerId: string, rendered: GameEntry): GameEntry =>
    readLatestEntry(roundNumber, playerId) ?? rendered;
  const check = selectRoundCheck({ ...round, entries: roundEntries });

  return (
    <div className="mx-auto flex h-svh w-full max-w-lg flex-col">
      <header className="px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 short:pt-[max(0.25rem,env(safe-area-inset-top))] short:pb-0.5">
        <ScreenHeader title={t('common.round', { number: roundNumber })}>
          <div className="flex gap-2">
            <Button
              variant="surface"
              aria-label={t('scoring.backToBids')}
              onClick={() => {
                onMovePhase({ round: roundNumber, phase: 'bidding' });
              }}
            >
              <Glyph name="pencil" className="size-5" />
            </Button>
            <Button variant="surface" aria-label={t('common.scores')} onClick={onScores}>
              <Glyph name="chart" className="size-5" />
            </Button>
          </div>
        </ScreenHeader>
      </header>

      <ScrollList className="flex flex-1 flex-col gap-2 px-4 pt-0 pb-2 short:gap-1.5 short:px-2 short:pb-1">
        {game.players.map((player, seat) => {
          const entry = roundEntries[seat];
          if (entry === undefined) return null;
          return (
            <li key={player.id}>
              <ResultCard
                player={player}
                entry={entry}
                cardCount={round.cardCount}
                hasExpansion={game.hasExpansion}
                isHarryLocked={isHarryLocked(roundEntries, entry)}
                isRascalLocked={isRascalLocked(roundEntries, entry)}
                onToggle={() => {
                  writeEntry.mutate({
                    roundNumber,
                    playerId: player.id,
                    edit: selectMadeToggleEdit(readLatest(player.id, entry)),
                  });
                }}
                onStepTricks={(direction) => {
                  writeEntry.mutate({
                    roundNumber,
                    playerId: player.id,
                    edit: selectMissedTricksStepEdit(
                      readLatest(player.id, entry),
                      direction,
                      round.cardCount,
                    ),
                  });
                }}
                onAddBonus={(kind) => {
                  writeEntry.mutate({
                    roundNumber,
                    playerId: player.id,
                    edit: addBonus(readLatest(player.id, entry).bonuses, kind, game.hasExpansion),
                  });
                }}
                onRemoveBonus={(kind) => {
                  writeEntry.mutate({
                    roundNumber,
                    playerId: player.id,
                    edit: removeBonus(readLatest(player.id, entry).bonuses, kind),
                  });
                }}
                onAdjustBid={(picked) => {
                  const latest = readLatest(player.id, entry);
                  writeEntry.mutate({
                    roundNumber,
                    playerId: player.id,
                    edit: withSeenCells(latest, {
                      bidAdjustment: selectNextBidAdjustment(latest.bidAdjustment, picked),
                    }),
                  });
                }}
                onStepRascalBet={(step) => {
                  const latest = readLatest(player.id, entry);
                  writeEntry.mutate({
                    roundNumber,
                    playerId: player.id,
                    edit: withSeenCells(latest, {
                      rascalBet: stepRascalBet(latest.rascalBet, step),
                    }),
                  });
                }}
              />
            </li>
          );
        })}
      </ScrollList>

      <footer className="flex flex-col gap-3 border-t border-outline px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] bg-planks short:gap-1 short:pt-1 short:pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <ErrorNote
          code={readRejectionCode(refusal.failure ?? moveFailure)}
          refused={refusal.refused}
        />
        <div className="flex items-center gap-2">
          <TrickTally
            counted={check.counted}
            expected={check.expected}
            isBalanced={check.isBalanced}
            label={t('scoring.tally', { counted: check.counted, expected: check.expected })}
            size="large"
          />
          <DiscardToggles
            round={round}
            onChange={(edit) => {
              writeRound.mutate({ roundNumber, edit });
            }}
          />
          <Button
            variant="primary"
            aria-label={check.isBalanced ? t('scoring.close') : t('scoring.closeBlocked')}
            disabled={!check.isBalanced}
            size="snugAction"
            className="flex-1"
            onClick={() => {
              onMovePhase(selectClosingMove(roundNumber));
              onRoundClosed();
            }}
          >
            <Glyph name="check" className="size-6.5" strokeWidth={3} />
          </Button>
        </div>
      </footer>
    </div>
  );
}
