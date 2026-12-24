import type { Action } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { RollHold } from '@site/components/atoms/RollHold';
import { TimeLeft } from '@site/components/atoms/RunningClock';
import { IconButton } from '@site/components/molecules/IconButton';
import type { LogSeat } from '@site/components/molecules/LogLine';
import { BoardStage } from '@site/components/organisms/BoardStage';
import { ImprovementRow } from '@site/components/organisms/cities/ImprovementRow';
import { DecisionSheets } from '@site/components/organisms/DecisionSheets';
import { GameBottomRow } from '@site/components/organisms/GameBottomRow';
import { GameDock } from '@site/components/organisms/GameDock';
import { GameFloats } from '@site/components/organisms/GameFloats';
import { GameScreenSheets } from '@site/components/organisms/GameScreenSheets';
import type { OpenSheet } from '@site/components/organisms/GameSheets';
import { HandRow } from '@site/components/organisms/HandRow';
import { LogStrip } from '@site/components/organisms/LogStrip';
import { TableSideColumn } from '@site/components/organisms/TableSideColumn';
import { RushOfferBar } from '@site/components/organisms/rush/RushOfferBar';
import {
  type BuildChoice,
  type BuildTileState,
  projectBuildTiles,
} from '@site/lib/build-choices.core';
import { useCardAim } from '@site/lib/card-aim.hook';
import * as cities from '@site/lib/cities-screen.core';
import type { GameCache } from '@site/lib/game-cache.core';
import * as hand from '@site/lib/game-hand.core';
import { selectRefusalLabelKey, selectSentenceLabelKey } from '@site/lib/game-labels.core';
import * as screen from '@site/lib/game-screen.core';
import { type LogEntry, projectRefusalEntry } from '@site/lib/log-entries.core';
import { projectLog, selectLogBarEntry } from '@site/lib/log-order.core';
import { paintSeat } from '@site/lib/panel-status.core';
import { useBuildPlanning } from '@site/lib/planned-builds.hook';
import { usePlayerNames } from '@site/lib/player-name.hook';
import { usePlayAction } from '@site/lib/queries/game.queries';
import { useShownReaction } from '@site/lib/reaction.store';
import { useRefusedSend } from '@site/lib/refused-send.hook';
import * as rush from '@site/lib/rush-screen.core';
import * as trade from '@site/lib/trade-draft.core';
import { useTradeDesk } from '@site/lib/trade-desk.hook';
import { selectActiveDeadline } from '@site/lib/turn-clock.core';
import { useHeldRoll } from '@site/lib/held-roll.hook';
import { useIsWideTable } from '@site/lib/wide-table.hook';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface GameScreenProps {
  readonly cache: GameCache;
  readonly token: string | null;
}

// @FollowsBlueprint organism-query-owning
export function GameScreen({ cache, token }: GameScreenProps) {
  const { t } = useTranslation('game');
  const { t: translateLog } = useTranslation('log');
  const { view } = cache;
  const play = usePlayAction(cache.code, token);
  const { shown, tumbling, settle } = useHeldRoll(cache);
  const own = screen.selectOwnSeat(view);
  const nameOf = usePlayerNames(cache.table);
  const shownReaction = useShownReaction();
  const deadline = selectActiveDeadline(view);
  const isWide = useIsWideTable();

  const [chosenBuild, setChosenBuild] = useState<BuildChoice | null>(null);
  const aim = useCardAim(view);
  const [prepared, setPrepared] = useState<Action | null>(null);
  const pending = screen.isOwingDecision(view) ? null : prepared;
  const awaited = hand.selectAwaitedAction(pending, play, view.revision);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const planning = useBuildPlanning(cache.code, view, chosenBuild);
  const { refusals, live: lastRefusal, send } = useRefusedSend(play, own, view.revision);
  const panels = screen.projectPanels(shown);
  const ownPanel = panels.find((panel) => panel.seat === own) ?? null;
  const isSpectating = own === null;
  const desk = useTradeDesk(view, play, send);
  const { draft, table, offer } = desk;
  const rushOffers = rush.listIncomingOffers(table);
  const rushOffer = rushOffers[0] ?? null;
  const corner = rush.selectRushCorner(view) ?? screen.selectCornerAction(view);
  const setup = screen.selectSetupProgress(view);
  const logLines = projectLog(shown.log, refusals, shown.harvest);
  const skip = cities.selectSkipDecision(view);
  const dock = skip === null ? hand.selectDockMode(desk.moment, draft, pending !== null) : 'log';
  const bankTrade = trade.findBankTrade(draft, view.legalActions);
  const handCards = hand.projectHandCards({ ...table, ownHand: shown.view.ownHand }, draft);
  const handStack = hand.selectHandStack(shown.view);
  const tradedCards = handCards.map((card) => card.card);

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
  const shownView = cities.aimProgressCard(hand.previewPlacement(view, awaited), aim.kind);

  const cancelAim = aim.kind === null ? null : aim.cancel;

  const onBoardAction = (action: Action) => {
    if (planning.isPlanning) {
      planning.toggle(action);
      return;
    }
    send(action, () => {
      aim.cancel();
      setChosenBuild(null);
    });
  };
  const chooseBuild = (tile: BuildTileState) => {
    aim.cancel();
    const isPurchase = tile.choice === 'development-card';
    if (isPurchase) setPrepared({ type: 'buy-development-card' });
    else setChosenBuild(chosenBuild === tile.choice ? null : tile.choice);
  };
  const playCard = (action: Action, nextBuild: BuildChoice | null) =>
    send(action, () => {
      setSheet(null);
      setChosenBuild(nextBuild);
    });

  const reactionsButton = (
    <IconButton
      concept="marker.reaction"
      label={t('reaction.open')}
      size="round"
      onPress={() => setSheet('reactions')}
    />
  );

  return (
    <div className="flex h-full flex-col gap-1 p-1 pb-safe sm:mx-auto sm:w-full sm:max-w-lg lg:max-w-none lg:flex-row-reverse [--sheet-width:32rem]">
      {tumbling === null ? null : <RollHold key={tumbling} onRest={settle} />}
      <TableSideColumn
        view={shown.view}
        panels={panels}
        nameOf={nameOf}
        isWide={isWide}
        entries={logLines}
        pinned={lastRefusal === null ? null : projectRefusalEntry(lastRefusal)}
        reactions={cache.reactions}
        ownColour={ownPanel?.colour ?? null}
        seatOf={seatOf}
        sentenceOf={sentenceOf}
      />
      <div className="contents lg:flex lg:min-h-0 lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-1">
        <div className="relative flex min-h-0 flex-1 flex-col">
          <BoardStage
            view={planning.showTargets(shownView)}
            seatColours={screen.listSeatColours(cache)}
            shownTypes={hand.selectShownTypes(view, chosenBuild, aim.kind)}
            manner={hand.selectPressManner(view, {
              isPlanning: planning.isPlanning,
              chosenBuild,
              aimedCard: aim.kind,
            })}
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
          <GameFloats
            skip={skip}
            isSending={play.isPending}
            onSkip={send}
            onCancelAim={dock === 'log' ? cancelAim : null}
          >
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
            <GameDock
              mode={dock}
              pending={pending}
              offer={offer}
              own={own}
              ownColour={ownPanel?.colour ?? null}
              proposer={screen.nameOfferParty(offer?.from ?? null, paintOf, nameOf)}
              draft={draft}
              isSending={play.isPending}
              canAccept={offer !== null && rush.canAcceptOffer(view, offer)}
              offered={tradedCards}
              nameOf={nameOf}
              paintOf={paintOf}
              onCycleReceived={desk.cycleReceived}
              onDropGiven={desk.dropGiven}
              onWithdraw={desk.withdraw}
              onConfirmWith={(partner) =>
                desk.sendOnOffer((offerId) => trade.composeConfirm(offerId, partner))
              }
              onCancelPending={() => setPrepared(null)}
              onConfirmPending={() => {
                if (pending !== null) send(pending, () => setPrepared(null));
              }}
              onAcceptOffer={() => desk.answer('accept')}
              onRefuseOffer={() => desk.answer('refuse')}
            />
          </GameFloats>
        </div>
        {isWide ? null : (
          <LogStrip
            latest={selectLogBarEntry(logLines, lastRefusal)}
            shakeKey={lastRefusal?.id ?? 0}
            seatOf={seatOf}
            sentenceOf={sentenceOf}
            onOpenLog={() => setSheet('log')}
          >
            {reactionsButton}
          </LogStrip>
        )}
        {view.cities !== null && !isSpectating ? (
          <ImprovementRow tracks={cities.projectImprovementTracks(view)} onImprove={setPrepared} />
        ) : null}
        <div className="contents lg:flex lg:shrink-0 lg:items-end lg:justify-end lg:gap-1">
          {isSpectating ? null : (
            <>
              <div className="contents lg:block lg:min-w-0 lg:flex-1 lg:pb-1.5">
                <HandRow
                  cards={handCards}
                  stack={handStack}
                  isLit={ownPanel?.isActive === true}
                  onCardTap={desk.liftCard}
                  onOpenStack={() => {
                    aim.cancel();
                    setSheet(handStack.kind);
                  }}
                />
              </div>
              <div className="contents lg:block lg:min-w-0 lg:flex-1">
                <GameBottomRow
                  mode={hand.selectBottomMode(dock, setup !== null)}
                  buildTiles={projectBuildTiles(view)}
                  chosenBuild={chosenBuild}
                  canPlan={planning.canPlan}
                  setupStep={setup?.current ?? 0}
                  ownPoints={screen.countOwnPoints(view)}
                  ownCards={screen.countOwnCards(shown.view)}
                  ownPanel={ownPanel}
                  canSendCounter={desk.canSend}
                  canTradeWithBank={bankTrade !== null}
                  bankRate={trade.readBankRate(bankTrade)}
                  canSendOffer={desk.canSend}
                  onCancelDraft={desk.cancel}
                  onSendCounter={() =>
                    desk.sendOnOffer((offerId) => trade.composeCounter(draft, offerId))
                  }
                  onTradeWithBank={() => desk.tradeWithBank(bankTrade)}
                  onSendOffer={desk.sendDraft}
                  onChooseBuild={chooseBuild}
                  onOpenOwnSeat={() => setSheet('own-seat')}
                />
              </div>
            </>
          )}
          {isWide ? reactionsButton : null}
        </div>
      </div>
      <DecisionSheets view={view} panels={panels} nameOf={nameOf} onSend={send} />
      <GameScreenSheets
        cache={shown}
        token={token}
        ownPanel={ownPanel}
        ownPaint={ownPaint}
        isBankShown={!isWide}
        sheet={sheet}
        logLines={logLines}
        nameOf={nameOf}
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        onOpen={setSheet}
        onPlayCard={playCard}
        onAimProgress={(kind) => {
          setSheet(null);
          setChosenBuild(null);
          aim.aim(kind);
        }}
      />
    </div>
  );
}
