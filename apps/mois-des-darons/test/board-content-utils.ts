import type { Board } from '@site/lib/queries/boards.queries';
import type { BoardComponent, BoardContent } from '@domain/board.types';

type ComponentOf<Kind extends BoardComponent['kind']> = Extract<BoardComponent, { kind: Kind }>;

const NO_SLICE = { filters: [], slider: null } as const;

// @FollowsBlueprint test-fixtures-object-mother
export function buildText(overrides: Partial<ComponentOf<'text'>> = {}): ComponentOf<'text'> {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    title: '',
    cells: 1,
    kind: 'text',
    text: 'Enquête sur un homme fatigué',
    isPoster: true,
    ...overrides,
  };
}

export function buildNumber(overrides: Partial<ComponentOf<'number'>> = {}): ComponentOf<'number'> {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Points du groupe',
    cells: 1,
    kind: 'number',
    measure: 'points',
    ...NO_SLICE,
    ...overrides,
  };
}

export function buildLight(overrides: Partial<ComponentOf<'light'>> = {}): ComponentOf<'light'> {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    title: '',
    cells: 1,
    kind: 'light',
    measure: 'goal-share',
    comparison: '>=',
    threshold: 50,
    onText: 'Mi-chemin',
    offText: 'Pas encore',
    ...NO_SLICE,
    ...overrides,
  };
}

export function buildShares(overrides: Partial<ComponentOf<'shares'>> = {}): ComponentOf<'shares'> {
  return {
    id: '44444444-4444-4444-8444-444444444444',
    title: '',
    cells: 1,
    kind: 'shares',
    by: 'limit',
    measure: 'points',
    ...NO_SLICE,
    ...overrides,
  };
}

export function buildBars(overrides: Partial<ComponentOf<'bars'>> = {}): ComponentOf<'bars'> {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    title: '',
    cells: 2,
    kind: 'bars',
    x: 'member',
    y: 'points',
    color: null,
    isCumulative: false,
    ...NO_SLICE,
    ...overrides,
  };
}

export function buildLine(overrides: Partial<ComponentOf<'line'>> = {}): ComponentOf<'line'> {
  return {
    id: '66666666-6666-4666-8666-666666666666',
    title: '',
    cells: 2,
    kind: 'line',
    x: 'day',
    y: 'points',
    color: 'member',
    isCumulative: true,
    ...NO_SLICE,
    ...overrides,
  };
}

export function buildBubbles(
  overrides: Partial<ComponentOf<'bubbles'>> = {},
): ComponentOf<'bubbles'> {
  return {
    id: '77777777-7777-4777-8777-777777777777',
    title: '',
    cells: 2,
    kind: 'bubbles',
    by: 'member',
    x: 'active-days',
    y: 'points',
    size: 'successes',
    ...NO_SLICE,
    ...overrides,
  };
}

export function buildCrossing(
  overrides: Partial<ComponentOf<'heat' | 'bars-3d'>> = {},
): ComponentOf<'heat' | 'bars-3d'> {
  return {
    id: '88888888-8888-4888-8888-888888888888',
    title: '',
    cells: 2,
    kind: 'heat',
    x: 'hour',
    y: 'member',
    measure: 'successes',
    ...NO_SLICE,
    ...overrides,
  };
}

export function buildBoardContent(overrides: Partial<BoardContent> = {}): BoardContent {
  return { name: 'Pantoufle dort-il ?', components: [buildNumber()], ...overrides };
}

export function buildBoard(overrides: Partial<Board> & { readonly id: string }): Board {
  return {
    author: { memberId: 'm1', pseudo: 'Pantoufle' },
    published: null,
    waiting: null,
    draft: null,
    isLastVersionRefused: false,
    ...overrides,
  };
}
