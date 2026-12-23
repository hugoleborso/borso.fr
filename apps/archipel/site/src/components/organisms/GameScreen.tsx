import type { Action, DevelopmentCardPlay } from '@domain/action.types';
import type { HandCard } from '@domain/board/board.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { OfferId } from '@domain/game-state.types';
import { TimeLeft, TimeSince } from '@site/components/atoms/RunningClock';
import type { LogSeat } from '@site/components/molecules/LogLine';
import { BoardStage } from '@site/components/organisms/BoardStage';
import { BarbarianTrack } from '@site/components/organisms/cities/BarbarianTrack';
import { ImprovementRow } from '@site/components/organisms/cities/ImprovementRow';
import { DecisionSheets } from '@site/components/organisms/DecisionSheets';
import { GameBottomRow } from '@site/components/organisms/GameBottomRow';
import { GameDock } from '@site/components/organisms/GameDock';
import { GameSheets, type OpenSheet } from '@site/components/organisms/GameSheets';
import { HandRow } from '@site/components/organisms/HandRow';
import { OpponentStrip } from '@site/components/organisms/OpponentStrip';
import { RushOfferBar } from '@site/components/organisms/rush/RushOfferBar';
import { listAwayEntries } from '@site/lib/away-entries.core';
import {
  type BuildChoice,
  type BuildTileState,
  projectBuildTiles,
} from '@site/lib/build-choices.core';
import { useCardAim } from '@site/lib/card-aim.hook';
import * as cities from '@site/lib/cities-screen.core';
import { projectDevelopmentCards } from '@site/lib/development-cards.core';
import type { GameCache } from '@site/lib/game-cache.core';
import * as hand from '@site/lib/game-hand.core';
import { selectRefusalLabelKey, selectSentenceLabelKey } from '@site/lib/game-labels.core';
import * as screen from '@site/lib/game-screen.core';
import type { LogEntry } from '@site/lib/log-entries.core';
import { projectLog, selectLogBarEntry } from '@site/lib/log-order.core';
import { navigateTo } from '@site/lib/navigation.store';
import { paintSeat } from '@site/lib/panel-status.core';
import { useBuildPlanning } from '@site/lib/planned-builds.hook';
import { usePlayerNames } from '@site/lib/player-name.hook';
import { usePlayAction, useResumeSeat, useSendReaction } from '@site/lib/queries/game.queries';
import { useShownReaction } from '@site/lib/reaction.store';
import { useRefusedSend } from '@site/lib/refused-send.hook';
import * as rush from '@site/lib/rush-screen.core';
import * as trade from '@site/lib/trade-draft.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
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
  const own = screen.selectOwnSeat(view);
  const resumeSeat = useResumeSeat(cache.code, token);
  const nameOf = usePlayerNames(cache.table);
  const shownReaction = useShownReaction();
  const deadline = screen.selectActiveDeadline(view);

  const [draft, setDraft] = useState<trade.TradeDraft>(trade.EMPTY_DRAFT);
  const [chosenBuild, setChosenBuild] = useState<BuildChoice | null>(null);
  const aim = useCardAim(view);
  const [prepared, setPrepared] = useState<Action | null>(null);
  const pending = screen.isOwingDecision(view) ? null : prepared;
  const awaited = hand.selectAwaitedAction(pending, play, view.revision);
  const [openSeat, setOpenSeat] = useState<SeatIndex | null>(null);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const planning = useBuildPlanning(cache.code, view, chosenBuild);
  const { refusals, live: lastRefusal, send } = useRefusedSend(play, own, view.revision);

  const panels = screen.projectPanels(cache);
  const ownPanel = panels.find((panel) => panel.seat === own) ?? null;
  const ownController = view.seats.find((seat) => seat.seat === own)?.controller;
  const awaySince = ownController?.kind === 'taken-over' ? ownController.since : null;
  const isSpectating = own === null;
  const moment = screen.selectTradeMoment(view);
  const offer = moment.kind === 'none' ? null : moment.offer;
  const rushOffers = rush.listIncomingOffers(view);
  const rushOffer = rushOffers[0] ?? null;
  const corner = rush.selectRushCorner(view) ?? screen.selectCornerAction(view);
  const setup = screen.selectSetupProgress(view);
  const logLines = projectLog(cache.log, refusals, cache.harvest);
  const canLiftCards = hand.canLiftHandCards(view);
  const skip = cities.selectSkipDecision(view);
  const dock = skip === null ? hand.selectDockMode(moment, draft, pending !== null) : 'log';
  const bankTrade = trade.findBankTrade(draft, view.legalActions);
  const barbarians = cities.projectBarbarianTrack(view);
  const handStack = hand.selectHandStack(view);
  const tradedCards = hand.projectHandCards(view, draft).map((card) => card.card);

  const paintOf = (seat: SeatIndex) => paintSeat(panels, seat);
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
  const blockerMover = screen.selectBlockerMover(view);
  const shownView = cities.aimProgressCard(hand.previewPlacement(view, pending), aim.kind);

  const resetTrade = () => setDraft(trade.EMPTY_DRAFT);
  const sendOnOffer = (compose: (offerId: OfferId) => Action) => {
    if (offer === null) return;
    send(compose(offer.id), resetTrade);
  };
  const answerOffer = (kind: 'accept' | 'refuse') =>
    sendOnOffer((offerId) => trade.composeAnswer(offerId, kind));
  const onBoardAction = (action: Action) => {
    if (planning.isPlanning) {
      planning.toggle(action);
      return;
    }
    const isPlacing = hand.isPlacement(action);
    if (isPlacing) setPrepared(action);
    else send(action, aim.cancel);
  };
  const onCardTap = (card: HandCard) => {
    if (!canLiftCards) return;
    setDraft(trade.liftCard(draft, card, view.ownHand?.hand ?? {}));
  };
  const chooseBuild = (tile: BuildTileState) => {
    aim.cancel();
    const isPurchase = tile.choice === 'development-card';
    if (isPurchase) {
      setPrepared({ type: 'buy-development-card' });
      return;
    }
    setChosenBuild(chosenBuild === tile.choice ? null : tile.choice);
  };
  const playCard = (action: Action, nextBuild: BuildChoice | null) =>
    send(action, () => {
      setSheet(null);
      setChosenBuild(nextBuild);
    });
  const playDevelopmentCard = (card: DevelopmentCardPlay) =>
    playCard(
      { type: 'play-development-card', card },
      card.kind === 'road-building' ? 'road' : null,
    );

  return (
    <div className="flex h-full flex-col gap-1 p-1 pb-safe sm:mx-auto sm:w-full sm:max-w-lg [--sheet-width:var(--container-lg)]">
      <OpponentStrip
        panels={isSpectating ? panels : screen.listOpponentPanels(panels, own)}
        nameOf={nameOf}
        openSeat={openSeat}
        onToggle={(seat) => setOpenSeat(openSeat === seat ? null : seat)}
        isSpectating={isSpectating}
      />
      {barbarians === null ? null : <BarbarianTrack barbarians={barbarians} />}
      {rushOffer === null || isSpectating ? null : (
        <RushOfferBar
          offer={rushOffer}
          offerCount={rushOffers.length}
          proposer={screen.nameOfferParty(rushOffer.from, paintOf, nameOf)}
          isSending={play.isPending}
          canAccept={rush.canAcceptOffer(view, rushOffer)}
          onAnswer={(kind) => send(trade.composeAnswer(rushOffer.id, kind))}
        />
      )}
      <BoardStage
        view={planning.showTargets(shownView)}
        seatColours={screen.listSeatColours(cache)}
        shownTypes={hand.selectShownTypes(view, chosenBuild, aim.kind)}
        lastRoll={screen.selectLastRoll(view)}
        eventDie={cities.selectLastEventDie(view)}
        isPaused={rush.isRushPaused(view)}
        blockerMover={blockerMover === null ? null : paintOf(blockerMover)}
        corner={corner}
        clock={deadline === null ? null : <TimeLeft deadline={deadline} />}
        isSpectating={isSpectating}
        spectatorCount={cache.spectatorCount}
        refusal={lastRefusal === null ? null : { ...lastRefusal, label: refusalLabel }}
        plans={planning.plans}
        awaited={awaited}
        reaction={screen.paintFrom(shownReaction, paintOf)}
        onAction={onBoardAction}
        onCorner={() => {
          const cornerAction = screen.readCornerAction(corner);
          if (cornerAction === null) return;
          send(cornerAction, () => setChosenBuild(null));
        }}
        onOpenMenu={() => setSheet('menu')}
      />
      <GameDock
        mode={dock}
        pending={pending}
        offer={offer}
        own={own}
        proposer={screen.nameOfferParty(offer?.from ?? null, paintOf, nameOf)}
        draft={draft}
        latest={selectLogBarEntry(logLines, lastRefusal)}
        shakeKey={lastRefusal?.id ?? 0}
        isSending={play.isPending}
        canAccept={offer !== null && rush.canAcceptOffer(view, offer)}
        skip={skip}
        onCancelAim={aim.kind === null ? null : aim.cancel}
        offered={tradedCards}
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        onCycleReceived={(card) => setDraft(trade.cycleReceived(draft, card))}
        onDropGiven={(card) => setDraft(trade.dropCard(draft, card))}
        onCancelPending={() => setPrepared(null)}
        onConfirmPending={() => {
          if (pending === null) return;
          send(pending, () => {
            setPrepared(null);
            setChosenBuild(null);
          });
        }}
        onSkip={send}
        onAcceptOffer={() => answerOffer('accept')}
        onRefuseOffer={() => answerOffer('refuse')}
        onOpenLog={() => setSheet('log')}
        onOpenReactions={() => setSheet('reactions')}
      />
      {view.cities !== null && !isSpectating ? (
        <ImprovementRow tracks={cities.projectImprovementTracks(view)} onImprove={setPrepared} />
      ) : null}
      {isSpectating ? null : (
        <HandRow
          cards={hand.projectHandCards(view, draft)}
          stack={handStack}
          onCardTap={onCardTap}
          onOpenStack={() => {
            aim.cancel();
            setSheet(handStack.kind);
          }}
        />
      )}
      {isSpectating ? null : (
        <GameBottomRow
          mode={hand.selectBottomMode(dock, setup !== null)}
          answers={offer === null ? [] : hand.projectOfferAnswers(offer)}
          buildTiles={projectBuildTiles(view)}
          chosenBuild={chosenBuild}
          canPlan={planning.canPlan}
          setupStep={setup?.current ?? 0}
          ownPoints={screen.countOwnPoints(view)}
          ownCards={screen.countOwnCards(view)}
          ownPaint={ownPaint}
          ownPanel={ownPanel}
          canSendCounter={trade.isDraftComplete(draft)}
          canTradeWithBank={bankTrade !== null}
          bankRate={trade.readBankRate(bankTrade)}
          canSendOffer={trade.isDraftComplete(draft)}
          nameOf={nameOf}
          paintOf={paintOf}
          onWithdraw={() => sendOnOffer(trade.composeWithdraw)}
          onConfirmWith={(partner) =>
            sendOnOffer((offerId) => trade.composeConfirm(offerId, partner))
          }
          onCancelDraft={resetTrade}
          onSendCounter={() => sendOnOffer((offerId) => trade.composeCounter(draft, offerId))}
          onTradeWithBank={() => {
            if (bankTrade !== null) send(bankTrade, resetTrade);
          }}
          onSendOffer={() =>
            send(trade.composeOffer(draft, screen.listOtherSeats(view)), resetTrade)
          }
          onChooseBuild={chooseBuild}
          onOpenOwnSeat={() => setSheet('own-seat')}
        />
      )}
      <DecisionSheets view={view} panels={panels} nameOf={nameOf} onSend={send} />
      <GameSheets
        sheet={sheet}
        developmentCards={projectDevelopmentCards(view)}
        progressCards={cities.projectProgressCards(view)}
        logLines={logLines}
        reactions={cache.reactions}
        awayLines={listAwayEntries(cache.log, own)}
        ownPanel={screen.countOwnPanel(ownPanel, view)}
        ownPaint={ownPaint}
        shouldOfferResume={ownPanel?.isTakenOver === true}
        timeAway={awaySince === null ? null : <TimeSince since={awaySince} />}
        isResuming={resumeSeat.isPending}
        nameOf={nameOf}
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        logTitle={translateLog('title')}
        onOpen={setSheet}
        onPlayDevelopment={playDevelopmentCard}
        onPlayProgress={(card) =>
          playCard({ type: 'play-progress-card', card }, card.kind === 'free-roads' ? 'road' : null)
        }
        onAimProgress={(kind) => {
          setSheet(null);
          setChosenBuild(null);
          aim.aim(kind);
        }}
        onReact={(reaction) => {
          sendReaction.mutate(reaction);
          setSheet(null);
        }}
        onGoHome={() => navigateTo({ name: 'home' })}
        onResume={() => resumeSeat.mutate()}
      />
    </div>
  );
}
