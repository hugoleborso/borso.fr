export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function buildText(text: string) {
  return { en: text, fr: `${text} fr` };
}

function buildChoices(ids: readonly string[]) {
  return ids.map((id) => ({ id, text: buildText(id) }));
}

export function buildPlanDocuments() {
  return ['centre', 'edge', 'hook', 'king'].map((id) => ({ id, label: buildText(id) }));
}

export function buildStrategyDocument(overrides: Record<string, unknown> = {}) {
  return {
    id: 'open-centre',
    fen: START_FEN,
    rating: 1300,
    question: buildText('What is your plan?'),
    plans: [
      { id: 'centre', moveUci: 'e2e4' },
      { id: 'edge', moveUci: 'a2a4' },
      { id: 'hook', moveUci: 'g2g4' },
    ],
    planAnswerId: 'centre',
    reasons: buildChoices(['space', 'speed', 'safety']),
    reasonAnswerId: 'space',
    planFeedback: buildText('The centre comes first.'),
    explanation: buildText('After e4, two lines open.'),
    ...overrides,
  };
}

export function buildPatternDocument(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    rating: 1400,
    name: buildText(id),
    idea: buildText('The idea.'),
    plansForReader: buildText('The plans.'),
    positions: [
      { id: 'one', fen: START_FEN, orientation: 'white' },
      { id: 'two', fen: START_FEN, orientation: 'black' },
    ],
    ...overrides,
  };
}

export function buildPatternDocuments() {
  return ['isolated', 'hedgehog', 'stonewall', 'carlsbad'].map((id) => buildPatternDocument(id));
}

export function buildWordDocument(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    rating: 1100,
    term: buildText(id),
    definition: buildText('The meaning.'),
    example: null,
    distractorIds: ['pin', 'fork', 'skewer', 'tempo'].filter((other) => other !== id),
    ...overrides,
  };
}

export function buildWordDocuments() {
  return ['pin', 'fork', 'skewer', 'tempo'].map((id) => buildWordDocument(id));
}

export function buildEndgameChoiceDocument(overrides: Record<string, unknown> = {}) {
  return {
    id: 'who-wins',
    fen: START_FEN,
    orientation: 'white',
    rating: 1200,
    question: buildText('Who wins?'),
    rule: buildText('The rule.'),
    kind: 'choice',
    choices: buildChoices(['white', 'draw', 'black']),
    answerId: 'draw',
    ...overrides,
  };
}

export function buildEndgameMoveDocument(overrides: Record<string, unknown> = {}) {
  return {
    id: 'promote',
    fen: '8/P6k/8/8/8/8/8/K7 w - - 0 1',
    orientation: 'white',
    rating: 1200,
    question: buildText('What do you play?'),
    rule: buildText('The rule.'),
    kind: 'move',
    solutionUci: ['a7a8q', 'h7g6', 'a8a7'],
    ...overrides,
  };
}
