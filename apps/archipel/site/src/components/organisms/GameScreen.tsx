import type { Action, ActionType, DevelopmentCardPlay } from '@domain/action.types';
import type { Resource } from '@domain/board/board.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { OfferId } from '@domain/game-state.types';
import type { LogSeat } from '@site/components/molecules/LogLine';
import { BoardStage } from '@site/components/organisms/BoardStage';
import { GameBottomRow } from '@site/components/organisms/GameBottomRow';
import { GameDock } from '@site/components/organisms/GameDock';
import { GameSheets, type OpenSheet } from '@site/components/organisms/GameSheets';
import { HandRow } from '@site/components/organisms/HandRow';
import { OpponentStrip } from '@site/components/organisms/OpponentStrip';
import { useCountdown } from '@site/lib/countdown.hook';
import type { GameCache } from '@site/lib/game-cache.core';
import {
  type BuildTileState,
  canLiftHandCards,
  countDevelopmentCardsHeld,
  isPlacement,
  previewPlacement,
  projectBuildTiles,
  projectDevelopmentCards,
  projectHandCards,
  projectOfferAnswers,
  selectBottomMode,
  selectDockMode,
  selectShownTypes,
} from '@site/lib/game-hand.core';
import { selectRefusalLabelKey, selectSentenceLabelKey } from '@site/lib/game-labels.core';
import {
  countOwnCards,
  countOwnPanel,
  countOwnPoints,
  listOpponentPanels,
  listOtherSeats,
  listSeatColours,
  listRobbablePanels,
  nameOfferParty,
  paintFrom,
  projectPanels,
  selectActiveDeadline,
  readCornerAction,
  selectCornerAction,
  selectDiscardDecision,
  selectLastRoll,
  selectOwnSeat,
  selectSetupProgress,
  selectStealDecision,
  selectTradeMoment,
} from '@site/lib/game-screen.core';
import { type LogEntry, projectLog, type RefusalNote } from '@site/lib/log-entries.core';
import { navigateTo } from '@site/lib/navigation.store';
import { usePlayerNames } from '@site/lib/player-name.hook';
import { usePlayAction, useResumeSeat, useSendReaction } from '@site/lib/queries/game.queries';
import { useShownReaction } from '@site/lib/reaction.store';
import {
  composeCounter,
  composeOffer,
  cycleReceived,
  dropCard,
  EMPTY_DRAFT,
  findBankTrade,
  isDraftComplete,
  liftCard,
  type TradeDraft,
} from '@site/lib/trade-draft.core';
import { paintPlayerColour, type SeatPaint } from '@site/styles/player-colours.utils';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface GameScreenProps {
  readonly cache: GameCache;
  readonly token: string | null;
}

// @FollowsBlueprint organism-query-owning
export function GameScreen({ cache, token }: GameScreenProps) {
  const { t: translateLog } = useTranslation('log');
  const { view } = cache;
  const play = usePlayAction(cache.code, token);
  const sendReaction = useSendReaction(cache.code, token);
  const own = selectOwnSeat(view);
  const resumeSeat = useResumeSeat(cache.code, token);
  const nameOf = usePlayerNames(cache.table);
  const shownReaction = useShownReaction();
  const clock = useCountdown(selectActiveDeadline(view));

  const [draft, setDraft] = useState<TradeDraft>(EMPTY_DRAFT);
  const [chosenBuild, setChosenBuild] = useState<ActionType | null>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [openSeat, setOpenSeat] = useState<SeatIndex | null>(null);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [refusals, setRefusals] = useState<readonly RefusalNote[]>([]);
  const [isResumeDismissed, setIsResumeDismissed] = useState(false);

  const panels = projectPanels(cache);
  const ownPanel = panels.find((panel) => panel.seat === own) ?? null;
  const shouldOfferResume = ownPanel?.isTakenOver === true && !isResumeDismissed;
  const isSpectating = own === null;
  const trade = selectTradeMoment(view);
  const offer = trade.kind === 'none' ? null : trade.offer;
  const corner = selectCornerAction(view);
  const setup = selectSetupProgress(view);
  const hand = view.ownHand?.hand ?? {};
  const logLines = projectLog(cache.log, refusals);
  const lastRefusal = refusals[0] ?? null;
  const canLiftCards = canLiftHandCards(view);
  const dock = selectDockMode(trade, draft, pending !== null);
  const bankTrade = findBankTrade(draft, view.legalActions);
  const steal = selectStealDecision(view);

  const paintOf = (seat: SeatIndex): SeatPaint | null => {
    const panel = panels.find((candidate) => candidate.seat === seat);
    return panel === undefined ? null : paintPlayerColour(panel.colour);
  };
  const seatOf = (seat: SeatIndex): LogSeat | null => {
    const panel = panels.find((candidate) => candidate.seat === seat);
    return panel === undefined ? null : { name: nameOf(seat), colour: panel.colour };
  };
  const sentenceOf = (line: LogEntry) =>
    line.refusal === null
      ? translateLog(selectSentenceLabelKey(line.sentence))
      : translateLog(selectRefusalLabelKey(line.refusal));
  const refusalLabel =
    lastRefusal === null ? '' : translateLog(selectRefusalLabelKey(lastRefusal.refusal));
  const ownPaint = ownPanel === null ? null : paintPlayerColour(ownPanel.colour);

  const send = (action: Action, onDone?: () => void) => {
    play.mutate(
      { action, revisionSeen: view.revision },
      {
        onSuccess: ({ refusal }) => {
          if (refusal === null) {
            onDone?.();
            return;
          }
          setRefusals((current) => [{ id: current.length + 1, seat: own, refusal }, ...current]);
        },
      },
    );
  };
  const resetTrade = () => setDraft(EMPTY_DRAFT);
  const dismissResume = () => setIsResumeDismissed(true);
  const sendOnOffer = (compose: (offerId: OfferId) => Action) => {
    if (offer === null) return;
    send(compose(offer.id), resetTrade);
  };
  const answerOffer = (kind: 'accept' | 'refuse') =>
    sendOnOffer((offerId) => ({ type: 'answer-trade', offer: offerId, answer: { kind } }));
  const onBoardAction = (action: Action) => {
    const isPlacing = isPlacement(action);
    if (isPlacing) {
      setPending(action);
      return;
    }
    send(action);
  };
  const onCardTap = (card: Resource) => {
    if (!canLiftCards) return;
    setDraft(liftCard(draft, card, hand));
  };
  const chooseBuild = (tile: BuildTileState) => {
    const isPurchase = tile.actionType === 'buy-development-card';
    if (isPurchase) {
      setPending({ type: 'buy-development-card' });
      return;
    }
    setChosenBuild(chosenBuild === tile.actionType ? null : tile.actionType);
  };
  const playDevelopmentCard = (card: DevelopmentCardPlay) => {
    const isRoadBuilding = card.kind === 'road-building';
    send({ type: 'play-development-card', card }, () => {
      setSheet(null);
      setChosenBuild(isRoadBuilding ? 'place-road' : null);
    });
  };

  return (
    <div className="flex h-full flex-col gap-1 p-1 pb-safe sm:mx-auto sm:w-full sm:max-w-lg">
      <OpponentStrip
        panels={isSpectating ? panels : listOpponentPanels(panels, own)}
        nameOf={nameOf}
        openSeat={openSeat}
        onToggle={(seat) => setOpenSeat(openSeat === seat ? null : seat)}
        isSpectating={isSpectating}
      />
      <BoardStage
        view={previewPlacement(view, pending)}
        seatColours={listSeatColours(cache)}
        shownTypes={selectShownTypes(view, chosenBuild)}
        lastRoll={selectLastRoll(view)}
        corner={corner}
        clock={clock}
        isSpectating={isSpectating}
        spectatorCount={cache.spectatorCount}
        refusal={lastRefusal === null ? null : { ...lastRefusal, label: refusalLabel }}
        reaction={paintFrom(shownReaction, paintOf)}
        onAction={onBoardAction}
        onCorner={() => {
          const cornerAction = readCornerAction(corner);
          if (cornerAction === null) return;
          send(cornerAction, () => setChosenBuild(null));
        }}
        onOpenMenu={() => setSheet('menu')}
      />
      <GameDock
        mode={dock}
        pending={pending}
        offer={offer}
        proposer={nameOfferParty(offer?.from ?? null, paintOf, nameOf)}
        draft={draft}
        latest={logLines[0] ?? null}
        shakeKey={lastRefusal?.id ?? 0}
        isSending={play.isPending}
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        onCycleReceived={(card) => setDraft(cycleReceived(draft, card))}
        onDropGiven={(card) => setDraft(dropCard(draft, card))}
        onCancelPending={() => setPending(null)}
        onConfirmPending={() => {
          if (pending === null) return;
          send(pending, () => {
            setPending(null);
            setChosenBuild(null);
          });
        }}
        onAcceptOffer={() => answerOffer('accept')}
        onRefuseOffer={() => answerOffer('refuse')}
        onOpenLog={() => setSheet('log')}
        onOpenReactions={() => setSheet('reactions')}
      />
      {isSpectating ? null : (
        <HandRow
          cards={projectHandCards(view, draft)}
          developmentCardCount={countDevelopmentCardsHeld(view)}
          onCardTap={onCardTap}
          onOpenDevelopment={() => setSheet('development')}
        />
      )}
      {isSpectating ? null : (
        <GameBottomRow
          mode={selectBottomMode(dock, setup !== null)}
          answers={offer === null ? [] : projectOfferAnswers(offer)}
          buildTiles={projectBuildTiles(view)}
          chosenBuild={chosenBuild}
          setupStep={setup?.current ?? 0}
          ownPoints={countOwnPoints(view)}
          ownCards={countOwnCards(view)}
          ownPaint={ownPaint}
          canSendCounter={isDraftComplete(draft)}
          canTradeWithBank={bankTrade !== null}
          canSendOffer={isDraftComplete(draft)}
          nameOf={nameOf}
          paintOf={paintOf}
          onWithdraw={() => sendOnOffer((offerId) => ({ type: 'withdraw-trade', offer: offerId }))}
          onConfirmWith={(partner) =>
            sendOnOffer((offerId) => ({ type: 'confirm-trade', offer: offerId, partner }))
          }
          onCancelDraft={resetTrade}
          onSendCounter={() => sendOnOffer((offerId) => composeCounter(draft, offerId))}
          onTradeWithBank={() => {
            if (bankTrade === null) return;
            send(bankTrade, resetTrade);
          }}
          onSendOffer={() => send(composeOffer(draft, listOtherSeats(view)), resetTrade)}
          onChooseBuild={chooseBuild}
          onOpenOwnSeat={() => setSheet('own-seat')}
        />
      )}
      <GameSheets
        sheet={sheet}
        revision={view.revision}
        hand={hand}
        discardCount={selectDiscardDecision(view)?.count ?? null}
        stealVictims={steal === null ? null : listRobbablePanels(panels, steal.victims)}
        developmentCards={projectDevelopmentCards(view)}
        logLines={logLines}
        ownPanel={countOwnPanel(ownPanel, view)}
        ownPaint={ownPaint}
        shouldOfferResume={shouldOfferResume}
        isResuming={resumeSeat.isPending}
        nameOf={nameOf}
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        logTitle={translateLog('title')}
        onOpen={setSheet}
        onDiscard={(cards) => send({ type: 'discard', cards })}
        onSteal={(victim) => send({ type: 'steal', victim })}
        onPlayDevelopment={playDevelopmentCard}
        onReact={(reaction) => {
          sendReaction.mutate(reaction);
          setSheet(null);
        }}
        onGoHome={() => navigateTo({ name: 'home' })}
        onResume={() => resumeSeat.mutate(undefined, { onSettled: dismissResume })}
        onDismissResume={dismissResume}
      />
    </div>
  );
}
