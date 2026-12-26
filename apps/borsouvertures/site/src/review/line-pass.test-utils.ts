import type { CardId } from '@domain/review-event.core';
import { buildExampleDeck } from '@/decks/deck.test-utils';
import type { BuiltDeck } from '@/decks/deck.utils';
import { createLinePassMachine, type LinePassMachine } from './line-pass-machine.utils';
import type { LineProgress } from './line-progress.core';
import { listPreparedCardIds, type PreparedLine, prepareLines } from './prepared-line.core';
import { buildReviewDriver } from './review-machine.test-utils';

interface PreparedLineSetup {
  isLearned?: boolean;
  deck?: BuiltDeck;
}

export function prepareExampleLine(
  lineName: string,
  { isLearned = true, deck = buildExampleDeck() }: PreparedLineSetup = {},
): PreparedLine {
  const ref = { deckId: deck.id, lineName };
  const progress: LineProgress = {
    ...ref,
    isLearned,
    dueCardIds: [],
    askedFromDay: null,
    lastPlayedAt: '',
  };
  const [prepared] = prepareLines([deck], [ref], [progress]);
  if (prepared === undefined) throw new Error(`the example holds no line ${lineName}`);
  return prepared;
}

interface LinePassDriver {
  driver: ReturnType<typeof buildReviewDriver>;
  machine: LinePassMachine;
  countCompletions: () => number;
  playUntilAsked: () => void;
}

// @FollowsBlueprint test-machine-driver
export function startLinePass(
  lines: readonly PreparedLine[],
  cardIdsToStore: ReadonlySet<CardId> = new Set(listPreparedCardIds(lines)),
): LinePassDriver {
  const driver = buildReviewDriver();
  const machine = createLinePassMachine(driver.options);
  const completions: string[] = [];
  machine.start({ lines, cardIdsToStore, onCompleted: () => completions.push('completed') });
  return {
    driver,
    machine,
    countCompletions: () => completions.length,
    playUntilAsked: () => {
      const waiting = new Set(['opponent-moving', 'pausing', 'wrong-shown']);
      while (waiting.has(machine.getSnapshot().phase)) driver.fireNextTimer();
    },
  };
}

export const MAIN_LINE_READER_MOVES = ['d7d5', 'e7e5', 'd5d4', 'b8c6'];
