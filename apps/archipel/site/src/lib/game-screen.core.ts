import type { Action, ActionType } from '@domain/action.types';
import type { DicePair } from '@domain/dice.types';
import type { BotLevel, PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type {
  ClassicDecision,
  PendingDecision,
  Supply,
  TradeOffer,
} from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import type { GameCache } from './game-cache.core';

export type AnswerMark = 'accept' | 'refuse' | 'counter' | 'waiting';

export interface PanelState {
  readonly seat: SeatIndex;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly botLevel: BotLevel | null;
  readonly points: number;
  readonly handCount: number;
  readonly developmentCardCount: number;
  readonly playedKnights: number;
  readonly roadLength: number;
  readonly supply: Supply;
  readonly isActive: boolean;
  readonly isAwaited: boolean;
  readonly answer: AnswerMark | null;
  readonly hasLongestRoad: boolean;
  readonly hasLargestArmy: boolean;
  readonly isConnected: boolean;
  readonly isTakenOver: boolean;
  readonly hasVotedDone: boolean;
}

export interface VoteTally {
  readonly votes: number;
  readonly voters: number;
}

export type CornerAction =
  | { readonly kind: 'roll'; readonly action: Action }
  | { readonly kind: 'end-turn'; readonly action: Action }
  | { readonly kind: 'pass-build-window'; readonly action: Action }
  | { readonly kind: 'place-settlement' }
  | { readonly kind: 'place-road' }
  | { readonly kind: 'vote-done'; readonly action: Action; readonly tally: VoteTally }
  | { readonly kind: 'voted'; readonly tally: VoteTally }
  | { readonly kind: 'paused' }
  | { readonly kind: 'wait' };

export type OwnDecision =
  | Extract<ClassicDecision, { kind: 'discard' }>
  | Extract<ClassicDecision, { kind: 'steal' }>
  | Extract<ClassicDecision, { kind: 'move-blocker' }>;

export type TradeMoment =
  | { readonly kind: 'none' }
  | { readonly kind: 'own-offer'; readonly offer: TradeOffer }
  | { readonly kind: 'incoming-offer'; readonly offer: TradeOffer };

// @FollowsBlueprint core-view-projection
export function selectOwnSeat(view: SeatView): SeatIndex | null {
  return view.viewer.kind === 'seat' ? view.viewer.seat : null;
}

export function selectActiveSeat(view: SeatView): SeatIndex | null {
  if (view.setup !== null) return view.setup.order[view.setup.step] ?? null;
  if (view.turn === null) return null;
  return view.turn.buildWindow?.seat ?? view.turn.seat;
}

function readAnswerMark(offer: TradeOffer, seat: SeatIndex): AnswerMark {
  return offer.answers.find((entry) => entry.seat === seat)?.answer.kind ?? 'waiting';
}

function selectOwnOffer(view: SeatView): TradeOffer | null {
  const own = selectOwnSeat(view);
  return view.trades.find((offer) => offer.from === own) ?? null;
}

function isAwaitedBy(pending: readonly PendingDecision[], seat: SeatIndex): boolean {
  return pending.some((decision) => 'seat' in decision && decision.seat === seat);
}

export function projectPanels(cache: GameCache): PanelState[] {
  const { view, table } = cache;
  const active = selectActiveSeat(view);
  const ownOffer = selectOwnOffer(view);
  return view.seats.map((seat) => {
    const entry = table.find((candidate) => candidate.seat === seat.seat);
    return {
      seat: seat.seat,
      nickname: entry?.nickname ?? '',
      colour: entry?.colour ?? 'red',
      botLevel: entry?.bot?.level ?? null,
      points: seat.publicVictoryPoints,
      handCount: seat.handCount,
      developmentCardCount: seat.developmentCardCount,
      playedKnights: seat.playedKnights,
      roadLength: seat.roadLength,
      supply: seat.supply,
      isActive: seat.seat === active,
      isAwaited: isAwaitedBy(view.pending, seat.seat),
      answer:
        ownOffer?.recipients.includes(seat.seat) === true
          ? readAnswerMark(ownOffer, seat.seat)
          : null,
      hasLongestRoad: view.awards.longestRoad === seat.seat,
      hasLargestArmy: view.awards.largestArmy === seat.seat,
      isConnected: cache.connectedSeats.includes(seat.seat) || entry?.kind === 'bot',
      isTakenOver: seat.controller.kind === 'taken-over',
      hasVotedDone: view.rush?.votedDone.includes(seat.seat) === true,
    };
  });
}

export function listOpponentPanels(
  panels: readonly PanelState[],
  own: SeatIndex | null,
): PanelState[] {
  return panels.filter((panel) => panel.seat !== own);
}

export function listSeatColours(cache: GameCache): PlayerColour[] {
  return cache.view.seats.map(
    (seat) => cache.table.find((entry) => entry.seat === seat.seat)?.colour ?? 'red',
  );
}

export function countOwnPoints(view: SeatView): number {
  const own = selectOwnSeat(view);
  const publicPoints = view.seats.find((seat) => seat.seat === own)?.publicVictoryPoints ?? 0;
  return publicPoints + (view.ownHand?.developmentCards['victory-point'] ?? 0);
}

export function countOwnCards(view: SeatView): number {
  return Object.values(view.ownHand?.hand ?? {}).reduce((total, count) => total + count, 0);
}

function findLegal(view: SeatView, type: ActionType): Action | null {
  return view.legalActions.find((action) => action.type === type) ?? null;
}

export function selectCornerAction(view: SeatView): CornerAction {
  const roll = findLegal(view, 'roll');
  if (roll !== null) return { kind: 'roll', action: roll };
  const pass = findLegal(view, 'pass-build-window');
  if (pass !== null) return { kind: 'pass-build-window', action: pass };
  const end = findLegal(view, 'end-turn');
  if (end !== null) return { kind: 'end-turn', action: end };
  if (view.phase !== 'setup') return { kind: 'wait' };
  if (findLegal(view, 'place-settlement') !== null) return { kind: 'place-settlement' };
  return findLegal(view, 'place-road') === null ? { kind: 'wait' } : { kind: 'place-road' };
}

export function selectOwnDecision(view: SeatView): OwnDecision | null {
  const own = selectOwnSeat(view);
  for (const decision of view.pending) {
    if (!('seat' in decision) || decision.seat !== own) continue;
    if (
      decision.kind === 'discard' ||
      decision.kind === 'steal' ||
      decision.kind === 'move-blocker'
    ) {
      return decision;
    }
  }
  return null;
}

export function selectTradeMoment(view: SeatView): TradeMoment {
  const own = selectOwnSeat(view);
  const ownOffer = selectOwnOffer(view);
  if (ownOffer !== null) return { kind: 'own-offer', offer: ownOffer };
  if (view.rush !== null) return { kind: 'none' };
  const incoming = view.trades.find((offer) => offer.recipients.some((seat) => seat === own));
  return incoming === undefined ? { kind: 'none' } : { kind: 'incoming-offer', offer: incoming };
}

export function selectLastRoll(view: SeatView): DicePair | null {
  return view.diceHistory.at(-1)?.dice ?? null;
}

const CLOCK_DEADLINES: ReadonlySet<string> = new Set(['turn-timer', 'build-window', 'rush-roll']);

export function selectActiveDeadline(view: SeatView): string | null {
  const deadline = view.deadlines.find((candidate) => CLOCK_DEADLINES.has(candidate.kind));
  return deadline?.at ?? null;
}

export function listOfferedOfType<TType extends ActionType>(
  view: SeatView,
  type: TType,
): Extract<Action, { type: TType }>[] {
  return view.legalActions.filter(
    (action): action is Extract<Action, { type: TType }> => action.type === type,
  );
}

export interface SetupProgress {
  readonly current: number;
  readonly isOwnTurn: boolean;
}

export const SETUP_STEPS: readonly ('settlement' | 'road')[] = [
  'settlement',
  'road',
  'settlement',
  'road',
];

const PLACEMENTS_PER_ROUND = 2;

export function selectSetupProgress(view: SeatView): SetupProgress | null {
  const { setup } = view;
  if (setup === null) return null;
  const round = setup.step < setup.order.length / PLACEMENTS_PER_ROUND ? 0 : 1;
  return {
    current: round * PLACEMENTS_PER_ROUND + (setup.awaiting === 'road' ? 1 : 0),
    isOwnTurn: selectActiveSeat(view) === selectOwnSeat(view),
  };
}

export function rankSeats(panels: readonly PanelState[], winner: SeatIndex | null): PanelState[] {
  return panels.toSorted((left, right) => {
    if (left.seat === winner) return -1;
    if (right.seat === winner) return 1;
    return right.points - left.points;
  });
}

export function isOfferable(view: SeatView): boolean {
  const own = selectOwnSeat(view);
  if (view.rush !== null) return own !== null && view.phase === 'rush-live';
  return view.turn?.seat === own && view.phase === 'main' && view.turn.buildWindow === null;
}

export function listOtherSeats(view: SeatView): SeatIndex[] {
  const own = selectOwnSeat(view);
  return view.seats.map((seat) => seat.seat).filter((seat) => seat !== own);
}

export function countBuildings(
  view: SeatView,
  seat: SeatIndex,
  kind: 'settlement' | 'city',
): number {
  return view.buildings.filter((building) => building.seat === seat && building.kind === kind)
    .length;
}

export function listRobbablePanels(
  panels: readonly PanelState[],
  victims: readonly SeatIndex[],
): PanelState[] {
  return panels.filter((panel) => victims.includes(panel.seat));
}

export function readCornerAction(corner: CornerAction): Action | null {
  return 'action' in corner ? corner.action : null;
}

export function selectDiscardDecision(
  view: SeatView,
): Extract<OwnDecision, { kind: 'discard' }> | null {
  const decision = selectOwnDecision(view);
  return decision?.kind === 'discard' ? decision : null;
}

export function selectStealDecision(
  view: SeatView,
): Extract<OwnDecision, { kind: 'steal' }> | null {
  const decision = selectOwnDecision(view);
  return decision?.kind === 'steal' ? decision : null;
}

const ANSWER_ICONS: Readonly<Record<AnswerMark, IconConcept>> = {
  accept: 'marker.accept',
  refuse: 'marker.refuse',
  counter: 'action.offer-trade',
  waiting: 'ui.waiting',
};

export function selectPanelStatusIcon(panel: PanelState): IconConcept | null {
  if (panel.answer !== null) return ANSWER_ICONS[panel.answer];
  if (panel.isTakenOver) return 'marker.bot';
  if (!panel.isConnected) return 'ui.disconnected';
  if (panel.hasVotedDone) return 'action.vote-done';
  if (panel.isActive || panel.isAwaited) return 'marker.clock';
  return null;
}

const PANELS_PER_ROW = 3;
const SPECTATOR_PANELS_PER_ROW = 2;
const SPECTATOR_SQUARE_TABLE = 4;

export function selectPanelsPerRow(panelCount: number, isSpectating: boolean): number {
  return isSpectating && panelCount === SPECTATOR_SQUARE_TABLE
    ? SPECTATOR_PANELS_PER_ROW
    : PANELS_PER_ROW;
}

export type RematchStep = 'start' | 'wait' | 'join' | 'none';

export function selectRematchStep(cache: GameCache): RematchStep {
  const own = selectOwnSeat(cache.view);
  if (own === null) return 'none';
  if (cache.rematchCode !== null) return 'join';
  return own === cache.hostSeat ? 'start' : 'wait';
}

export interface SeatColours {
  readonly body: string;
  readonly ink: string;
}

export function paintFrom<TShown extends { readonly from: SeatIndex | null }, TPaint>(
  shown: TShown | null,
  paintOf: (seat: SeatIndex) => TPaint | null,
): (TShown & { readonly paint: TPaint | null }) | null {
  if (shown === null) return null;
  return { ...shown, paint: shown.from === null ? null : paintOf(shown.from) };
}

export function nameOfferParty(
  from: SeatIndex | null,
  paintOf: (seat: SeatIndex) => SeatColours | null,
  nameOf: (seat: SeatIndex) => string,
): (SeatColours & { readonly name: string }) | null {
  if (from === null) return null;
  const paint = paintOf(from);
  if (paint === null) return null;
  return { body: paint.body, ink: paint.ink, name: nameOf(from) };
}

export function countOwnPanel(
  ownPanel: PanelState | null,
  view: SeatView,
): (PanelState & { readonly points: number; readonly handCount: number }) | null {
  if (ownPanel === null) return null;
  return { ...ownPanel, points: countOwnPoints(view), handCount: countOwnCards(view) };
}

export function selectRematchToJoin(step: RematchStep, rematchCode: string | null): string | null {
  return step === 'join' ? rematchCode : null;
}
