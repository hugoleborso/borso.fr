// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSyncExternalStore } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '@/i18n/i18n';
import { queryClient } from '@/lib/query-client.setup';
import { stubBoardGeometry } from '@/routes/trainer-page.test-utils';
import { setEvaluationBarShown } from '@/state/appState';
import type { TrainingCard } from '@/training/training-card.types';
import {
  buildChoiceStep,
  buildHiddenMoves,
  buildMovesStep,
  buildTrainingCard,
  buildTrainingDriver,
  ROOKS_BEFORE_INTRO,
  say,
} from '@/training/training-machine.test-utils';
import { createTrainingMachine } from '@/training/training-machine.utils';
import { TrainingAskedCard } from './TrainingAskedCard';

const SQUARE_PX = 40 / 8;
const QUEUED_MOVE = '[data-queued-move]';
const EVALUATION_BAR = { name: /^Evaluation/ };
const ALL_MOVES = { name: /^[KQRBN]?[a-h]?x?[a-h][1-8][+#]?$/ };

const session = vi.hoisted(() => ({ current: { machine: {} } }));

vi.mock('@/training/training-machine.setup', () => ({
  trainingMachine: new Proxy(
    {},
    { get: (_target, name): unknown => Reflect.get(session.current.machine, name) },
  ),
}));

function buildMovesCard(overrides: Partial<TrainingCard> = {}): TrainingCard {
  return buildTrainingCard('rooks', {
    board: {
      fen: ROOKS_BEFORE_INTRO,
      orientation: 'white',
      introMoveUci: 'b8a8',
      arePiecesHidden: false,
    },
    steps: [buildMovesStep()],
    explanation: say('The back rank.'),
    ...overrides,
  });
}

function openCard(card = buildMovesCard(), isIntroPlayed = true) {
  const driver = buildTrainingDriver();
  const machine = createTrainingMachine(driver.options);
  session.current.machine = machine;
  machine.start({ skill: 'tactics', cards: [card, buildTrainingCard('next')], seed: 'seed' });

  function AskedCard() {
    const snapshot = useSyncExternalStore(machine.subscribe, machine.getSnapshot);
    if (snapshot.card === null) return null;
    return (
      <TrainingAskedCard
        card={snapshot.card}
        snapshot={snapshot}
        readText={(ref) => (ref.kind === 'content' ? ref.text.en : ref.key)}
        onLeave={() => undefined}
      />
    );
  }

  function fireNextTimer(): void {
    act(() => {
      driver.fireNextTimer();
    });
  }

  render(
    <QueryClientProvider client={queryClient}>
      <AskedCard />
    </QueryClientProvider>,
  );
  if (isIntroPlayed && driver.pendingTimers.length > 0) fireNextTimer();
  return { ...driver, fireNextTimer, machine };
}

function play(machine: { playMove: (uci: string) => unknown }, uci: string): void {
  act(() => {
    machine.playMove(uci);
  });
}

async function press(name: string): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name }));
}

function tapSquare(boardId: string, square: string): void {
  const element = document.querySelector(`#${boardId}-square-${square}`);
  if (element === null) throw new Error(`no square ${square}`);
  const finger = {
    pointerId: 1,
    isPrimary: true,
    button: 0,
    clientX: ('abcdefgh'.indexOf(square.charAt(0)) + 0.5) * SQUARE_PX,
    clientY: (8.5 - Number(square.charAt(1))) * SQUARE_PX,
  };
  fireEvent.pointerDown(element, finger);
  fireEvent.pointerUp(element, finger);
}

function moveOnBoard(from: string, target: string): void {
  for (const square of [from, target]) tapSquare('analysis-board', square);
}

function listMoves(): string[] {
  return screen.queryAllByRole('button', ALL_MOVES).map(({ textContent }) => textContent);
}

function readCurrentMove(): string | undefined {
  return screen
    .queryAllByRole('button', ALL_MOVES)
    .find((button) => button.getAttribute('aria-current') === 'step')?.textContent;
}

function listTabs(): string[] {
  return screen
    .queryAllByRole('tab')
    .map((tab) => `${tab.textContent} ${tab.getAttribute('aria-selected')}`);
}

function readColour(square: string): string {
  const layer = document.querySelector(`#analysis-board-square-${square}`)?.lastElementChild;
  return layer instanceof HTMLElement ? layer.style.backgroundColor : 'no square';
}

function readPawns(): string[] {
  return ['e2', 'e4', 'c7', 'c5'].filter(
    (square) => document.querySelector(`#bors-board-square-${square} [data-piece]`) !== null,
  );
}

function readRooks(): string[] {
  return ['a8', 'e8', 'e2', 'e1'].filter(
    (square) => document.querySelector(`#bors-board-square-${square} [data-piece$=R]`) !== null,
  );
}

function readBoard(): string | undefined {
  const board = document.querySelector('[data-board-side]');
  return board?.innerHTML.replaceAll(/Dnd\w+-\d+/g, '');
}

function isDisabled(name: string): boolean {
  return screen.getByRole('button', { name }).hasAttribute('disabled');
}

async function waitForLanding(): Promise<void> {
  await waitFor(() => {
    expect(isDisabled('Previous move')).toBe(false);
  });
}

beforeEach(async () => {
  await i18next.changeLanguage('en');
  stubBoardGeometry();
  setEvaluationBarShown(true);
});

// @FollowsBlueprint test-component-render
describe('opening the analysis', () => {
  it('is offered after a wrong answer, never before it nor on the next question', async () => {
    const wrong = openCard();
    expect(screen.queryByRole('button', { name: 'Analyse' })).toBeNull();
    play(wrong.machine, 'g2g3');
    expect(screen.getByRole('button', { name: 'Analyse' })).toBeTruthy();
    await press('Next');
    expect(screen.queryByRole('button', { name: 'Analyse' })).toBeNull();
  });

  it('is offered after a right answer, and after the answer is shown', async () => {
    const right = openCard(buildMovesCard({ steps: [buildMovesStep({ solutionUci: ['e2e8'] })] }));
    play(right.machine, 'e2e8');
    expect(screen.getByRole('heading', { name: 'Right!' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Analyse' })).toBeTruthy();
    await press('Next');
    act(() => {
      right.machine.start({
        skill: 'tactics',
        cards: [
          buildTrainingCard('shown', { steps: [buildMovesStep()], explanation: say('Because') }),
        ],
        seed: '',
      });
    });
    await press('Show');
    expect(screen.getByRole('button', { name: 'Analyse' })).toBeTruthy();
  });

  it('is not offered on a card that asked for no move', async () => {
    openCard(buildTrainingCard('plan', { explanation: say('Because') }));
    await press('Trade');
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Analyse' })).toBeNull();
  });

  it('brings back the same verdict, changes nothing of the session and goes on', async () => {
    const { machine, storedEvents } = openCard(
      buildMovesCard({ steps: [buildMovesStep({ solutionUci: ['e2e8'] })] }),
    );
    play(machine, 'e2e8');
    const verdict = screen.getByRole('heading', { name: 'Right!' });
    const answered = machine.getSnapshot();
    const eventCount = storedEvents.length;
    await press('Analyse');
    expect(screen.queryByRole('heading', { name: 'Right!' })).toBeNull();
    moveOnBoard('a8', 'e8');
    expect(listMoves()).toEqual(['Re8+', 'Rxe8']);
    await press('Back to the answer');
    expect(screen.getByRole('heading', { name: 'Right!' })).toBe(verdict);
    expect(machine.getSnapshot()).toBe(answered);
    expect(storedEvents).toHaveLength(eventCount);
    await press('Next');
    expect(machine.getSnapshot().askNumber).toBe(2);
  });

  it('opens on the wrong move even before the board shows the right one', async () => {
    const { machine, fireNextTimer } = openCard();
    play(machine, 'g2g3');
    await press('Analyse');
    fireNextTimer();
    expect(listMoves()).toEqual(['g3']);
    expect(readCurrentMove()).toBe('g3');
  });

  it('gives each of the two boards its own name', async () => {
    const { machine } = openCard();
    play(machine, 'g2g3');
    await press('Analyse');
    const ids = [...document.querySelectorAll('[id*="-square-"]')].map(({ id }) => id);
    expect(ids).toHaveLength(128);
    expect(new Set(ids).size).toBe(128);
  });
});

describe('the lines of the analysis', () => {
  it('opens on his moves, after the last one, and shows the solution in the other tab', async () => {
    const { machine } = openCard();
    play(machine, 'g2g3');
    await press('Analyse');
    expect(listTabs()).toEqual(['My moves true', 'Solution false']);
    expect(readCurrentMove()).toBe('g3');
    expect([readColour('g2'), readColour('g3')]).not.toContain('');
    await userEvent.click(screen.getByRole('tab', { name: 'Solution' }));
    expect(listTabs()).toEqual(['My moves false', 'Solution true']);
    expect(listMoves()).toEqual(['Re8+', 'Rxe8', 'Rxe8#']);
    expect(readCurrentMove()).toBeUndefined();
  });

  it('shows one line, no tabs and the question, when he played no move', async () => {
    openCard();
    await press('Show');
    await press('Analyse');
    expect(listTabs()).toEqual([]);
    expect(listMoves()).toEqual(['Re8+', 'Rxe8', 'Rxe8#']);
    expect(readCurrentMove()).toBeUndefined();
    expect([readColour('b8'), readColour('a8')]).not.toContain('');
  });

  it('steps by the buttons and by a tap on a move, and stops at each end', async () => {
    openCard();
    await press('Show');
    await press('Analyse');
    expect(isDisabled('Previous move')).toBe(true);
    await press('Next move');
    expect(readCurrentMove()).toBe('Re8+');
    expect([readColour('e2'), readColour('e8')]).not.toContain('');
    expect([readColour('b8'), readColour('a8')]).toEqual(['', '']);
    await press('Rxe8#');
    expect(isDisabled('Next move')).toBe(true);
    await press('Previous move');
    expect(readCurrentMove()).toBe('Rxe8');
  });

  it('writes the moves and the buttons in French', async () => {
    await i18next.changeLanguage('fr');
    const { machine } = openCard();
    play(machine, 'g2g3');
    await press('Analyser');
    expect(listTabs()).toEqual(['Mes coups true', 'Solution false']);
    await userEvent.click(screen.getByRole('tab', { name: 'Solution' }));
    expect(screen.getByRole('button', { name: 'Te8+' })).toBeTruthy();
  });

  it('plays an idea of either side, then puts the line back', async () => {
    openCard();
    await press('Show');
    await press('Analyse');
    expect(isDisabled('Put the line back')).toBe(true);
    moveOnBoard('e2', 'e8');
    expect(readCurrentMove()).toBe('Re8+');
    expect(listMoves()).toEqual(['Re8+', 'Rxe8', 'Rxe8#']);
    expect(isDisabled('Put the line back')).toBe(true);
    await press('Previous move');
    moveOnBoard('g2', 'g3');
    moveOnBoard('g8', 'f8');
    expect(listMoves()).toEqual(['g3', 'Kf8']);
    await press('Put the line back');
    expect(listMoves()).toEqual(['Re8+', 'Rxe8', 'Rxe8#']);
    expect(readCurrentMove()).toBeUndefined();
    expect(isDisabled('Put the line back')).toBe(true);
  });

  it('forgets an idea when a tab is chosen, the selected one too', async () => {
    const { machine } = openCard();
    play(machine, 'g2g3');
    await press('Analyse');
    moveOnBoard('g8', 'f8');
    expect(listMoves()).toEqual(['g3', 'Kf8']);
    await userEvent.click(screen.getByRole('tab', { name: 'My moves' }));
    expect(listMoves()).toEqual(['g3']);
    expect(readCurrentMove()).toBeUndefined();
  });
});

describe('the evaluation bar', () => {
  it('is in the analysis only, never on the question nor on the verdict', async () => {
    const { machine } = openCard();
    expect(screen.queryByRole('img', EVALUATION_BAR)).toBeNull();
    play(machine, 'g2g3');
    expect(screen.queryByRole('img', EVALUATION_BAR)).toBeNull();
    await press('Analyse');
    expect(screen.getByRole('img', EVALUATION_BAR)).toBeTruthy();
    await press('Back to the answer');
    expect(screen.queryByRole('img', EVALUATION_BAR)).toBeNull();
  });

  it('obeys its setting', async () => {
    setEvaluationBarShown(false);
    const { machine } = openCard();
    play(machine, 'g2g3');
    await press('Analyse');
    expect(document.querySelector('[data-evaluation-bar]')).toBeNull();
  });
});

describe('an opening to name', () => {
  const openingCard = buildTrainingCard('opening', {
    skill: 'openings',
    board: {
      fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      orientation: 'white',
      introMoveUci: 'c7c5',
      arePiecesHidden: false,
      movesFromStartUci: ['e2e4', 'c7c5'],
    },
    explanation: say('The Sicilian.'),
  });

  async function openLandedCard() {
    const opened = openCard(openingCard);
    await waitForLanding();
    return opened;
  }

  it('waits for the last move to land before an arrow works', async () => {
    openCard(openingCard);
    expect(isDisabled('Previous move')).toBe(true);
    await waitForLanding();
    expect(isDisabled('Next move')).toBe(true);
  });

  it('fades an arrow that does nothing, as the step buttons of the analysis fade', async () => {
    await openLandedCard();
    const arrow = screen.getByRole('button', { name: 'Next move' });
    expect(arrow.className).toContain('disabled:opacity-60');
  });

  it('goes back and forward one move per tap, and stops at each end', async () => {
    const { machine } = await openLandedCard();
    const asked = machine.getSnapshot();
    expect(readPawns()).toEqual(['e4', 'c5']);
    expect(isDisabled('Next move')).toBe(true);
    await press('Previous move');
    expect(readPawns()).toEqual(['e4', 'c7']);
    await press('Previous move');
    expect(readPawns()).toEqual(['e2', 'c7']);
    expect(isDisabled('Previous move')).toBe(true);
    await press('Next move');
    await press('Next move');
    expect(readPawns()).toEqual(['e4', 'c5']);
    expect(machine.getSnapshot()).toBe(asked);
  });

  it.each(['Attack', 'Show'])('shows the card again when he taps %s from a step', async (name) => {
    const { machine } = await openLandedCard();
    await press('Previous move');
    await press(name);
    expect(readPawns()).toEqual(['e4', 'c5']);
    expect(machine.getSnapshot().cardOutcome).toBe(name === 'Attack' ? 'recalled' : 'missed');
    expect(screen.queryByRole('button', { name: 'Previous move' })).toBeNull();
  });

  it('starts on its position when it is asked again', async () => {
    const { machine, fireNextTimer } = await openLandedCard();
    await press('Previous move');
    await press('Show');
    await press('Next');
    await press('Attack');
    act(() => {
      machine.advance();
    });
    expect(machine.getSnapshot().isReturn).toBe(true);
    expect(isDisabled('Previous move')).toBe(true);
    while (machine.getSnapshot().isBoardMoving) fireNextTimer();
    await waitForLanding();
    expect(readPawns()).toEqual(['e4', 'c5']);
    expect(isDisabled('Next move')).toBe(true);
  });

  it('shows the arrows on no other question', () => {
    openCard();
    expect(screen.queryByRole('button', { name: 'Previous move' })).toBeNull();
  });
});

describe('a wrong answer', () => {
  it('does not shake the board', () => {
    const { machine } = openCard();
    play(machine, 'g2g3');
    const board = document.querySelector('#bors-board-board');
    expect(board).not.toBeNull();
    expect(board?.closest('.animate-shake')).toBeNull();
  });
});

describe('a question on moves to imagine', () => {
  const card = buildTrainingCard('imagine', {
    skill: 'vision',
    steps: [buildChoiceStep({ prompt: say('Who wins?'), hiddenMoves: buildHiddenMoves() })],
    explanation: say('White mates.'),
  });

  it('reads the label, the moves on a line of their own, then the question', () => {
    openCard(card);
    const label = screen.getByText('In your head');
    const moves = screen.getByText('2. Re8 Rxe8 3. Rxe8');
    const question = screen.getByText('Who wins?');
    const { DOCUMENT_POSITION_FOLLOWING: isBefore } = Node;
    expect(label.compareDocumentPosition(moves)).toBe(isBefore);
    expect(moves.compareDocumentPosition(question)).toBe(isBefore);
  });

  it('draws the board as it draws it on a question with no such move', () => {
    openCard(card);
    const board = readBoard();
    cleanup();
    openCard(buildTrainingCard('plain', { explanation: say('Because') }));
    expect(board).toBeTruthy();
    expect(readBoard()).toBe(board);
  });

  it('writes the label and the moves in French', async () => {
    await i18next.changeLanguage('fr');
    openCard(card);
    expect(screen.getByText('De tête')).toBeTruthy();
  });

  it('shows no such line on another question', () => {
    openCard(buildTrainingCard('plan', { explanation: say('Because') }));
    expect(screen.queryByText('In your head')).toBeNull();
  });

  it.each(['Attack', 'Trade', 'Show'])(
    'plays the moves on the board after %s, and keeps them beside the explanation',
    async (name) => {
      const { fireNextTimer, pendingTimers } = openCard(card);
      expect(readRooks()).toEqual(['a8', 'e2', 'e1']);
      await press(name);
      const verdict = within(
        screen.getByRole('heading', { level: 3 }).closest('section') ?? document.body,
      );
      expect(verdict.getByText('2. Re8 Rxe8 3. Rxe8')).toBeTruthy();
      expect(verdict.getByText('White mates.')).toBeTruthy();
      fireNextTimer();
      expect(readRooks()).toEqual(['a8', 'e8', 'e1']);
      while (pendingTimers.length > 0) fireNextTimer();
      expect(readRooks()).toEqual(['e8']);
    },
  );
});

describe('a promotion played before the opponent has moved', () => {
  it('is asked again, and is no miss, when the answer takes another piece', async () => {
    const lasker = buildMovesCard({
      board: {
        fen: 'rn1qkbnr/pp3Ppp/8/1bp5/4p3/8/PPP2PPP/RNBQK1NR b KQkq - 0 7',
        orientation: 'white',
        introMoveUci: 'e8e7',
        arePiecesHidden: false,
      },
      steps: [buildMovesStep({ solutionUci: ['f7g8n'] })],
    });
    const { machine, storedEvents, fireNextTimer } = openCard(lasker, false);
    for (const square of ['f7', 'g8']) tapSquare('bors-board', square);
    fireNextTimer();
    expect(document.querySelector(QUEUED_MOVE)).not.toBeNull();
    await waitFor(() => {
      expect(document.querySelector(QUEUED_MOVE)).toBeNull();
    });
    expect(machine.getSnapshot()).toMatchObject({ phase: 'asking', stepOutcome: null });
    expect(storedEvents).toEqual([]);
  });
});
