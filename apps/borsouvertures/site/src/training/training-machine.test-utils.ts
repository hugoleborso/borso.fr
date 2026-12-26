import type { CardId, ReviewEvent } from '@domain/review-event.core';
import type { ProductEvent } from '@/observability/error-reporting.core';
import { buildEventId, PHONE } from '@/review/review.test-utils';
import type {
  ChoiceStep,
  MovesStep,
  SquaresStep,
  StepHiddenMoves,
  TextRef,
  TrainingCard,
} from './training-card.types';
import type { DailyGoal, TrainingMachineOptions } from './training-machine.types';

interface ScheduledCallback {
  callback: () => void;
  delayMilliseconds: number;
}

interface TrainingDriver {
  options: TrainingMachineOptions;
  storedEvents: ReviewEvent[];
  returnFinds: CardId[];
  productEvents: ProductEvent[];
  pendingTimers: ScheduledCallback[];
  fireNextTimer: () => void;
  dailyGoal: { current: DailyGoal };
  motion: { isReduced: boolean };
}

const POINTS_PER_COMBO = 10;

export function say(english: string, french = `${english} (fr)`): TextRef {
  return { kind: 'content', text: { en: english, fr: french } };
}

export function buildChoiceStep(overrides: Partial<ChoiceStep> = {}): ChoiceStep {
  return {
    kind: 'choice',
    prompt: say('Which plan?'),
    choices: [
      { id: 'attack', label: say('Attack') },
      { id: 'trade', label: say('Trade') },
      { id: 'wait', label: say('Wait') },
    ],
    answerId: 'attack',
    feedback: null,
    ...overrides,
  };
}

export function buildMovesStep(overrides: Partial<MovesStep> = {}): MovesStep {
  return {
    kind: 'moves',
    prompt: say('Best move?'),
    solutionUci: ['e2e8', 'a8e8', 'e1e8'],
    acceptedFirstMovesUci: [],
    feedback: null,
    ...overrides,
  };
}

export function buildSquaresStep(overrides: Partial<SquaresStep> = {}): SquaresStep {
  return {
    kind: 'squares',
    prompt: say('Where does the knight go?'),
    answerSquares: ['a3', 'c3'],
    feedback: null,
    ...overrides,
  };
}

export function buildHiddenMoves(overrides: Partial<StepHiddenMoves> = {}): StepHiddenMoves {
  return {
    text: { en: '2. Re8 Rxe8 3. Rxe8', fr: '2. Te8 Txe8 3. Txe8' },
    playedAfterAnswerUci: ['e2e8', 'a8e8', 'e1e8'],
    ...overrides,
  };
}

export const ROOKS_BEFORE_INTRO = '1r4k1/5ppp/8/8/8/8/4RPPP/4R1K1 b - - 0 1';
export const ROOKS_ASKED = 'r5k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 1 2';

export function buildTrainingCard(
  subject: string,
  overrides: Partial<TrainingCard> = {},
): TrainingCard {
  return {
    cardId: `tactic:${subject}`,
    skill: 'tactics',
    rating: 1200,
    board: {
      fen: ROOKS_ASKED,
      orientation: 'white',
      introMoveUci: null,
      arePiecesHidden: false,
    },
    steps: [buildChoiceStep()],
    explanation: null,
    sourceUrl: null,
    ...overrides,
  };
}

// @FollowsBlueprint test-machine-driver
export function buildTrainingDriver(): TrainingDriver {
  const storedEvents: ReviewEvent[] = [];
  const returnFinds: CardId[] = [];
  const productEvents: ProductEvent[] = [];
  const pendingTimers: ScheduledCallback[] = [];
  const dailyGoal = { current: { points: 0, goal: 100, isReached: false } };
  const motion = { isReduced: false };
  const sequence = { next: 1 };
  return {
    storedEvents,
    returnFinds,
    productEvents,
    pendingTimers,
    dailyGoal,
    motion,
    fireNextTimer: () => {
      const next = pendingTimers.shift();
      if (!next) throw new Error('no pending timer');
      next.callback();
    },
    options: {
      readNow: () => new Date('2026-01-10T23:30:00.000Z'),
      readUtcOffsetMinutes: () => 60,
      readDeviceId: () => PHONE,
      buildEventId: () => {
        const eventId = buildEventId(sequence.next);
        sequence.next += 1;
        return eventId;
      },
      storeReviewEvent: (event) => {
        storedEvents.push(event);
      },
      storeReturnFind: (cardId) => {
        returnFinds.push(cardId);
      },
      recordProductEvent: (event) => {
        productEvents.push(event);
      },
      scheduleTimeout: (callback, delayMilliseconds) => {
        pendingTimers.push({ callback, delayMilliseconds });
      },
      selectCardPoints: (_card, combo) => combo * POINTS_PER_COMBO,
      readDailyGoal: () => dailyGoal.current,
      isMotionReduced: () => motion.isReduced,
    },
  };
}
