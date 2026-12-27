import type { BoardComponent, BoardContent } from '@domain/board.types';
import {
  buildBars,
  buildBubbles,
  buildCrossing,
  buildLight,
  buildLine,
  buildNumber,
  buildShares,
  buildText,
} from '../board-content-utils';
import { type Answer, type Api, memberIdAt, pseudoAt, times, VIEWER } from './month.fixture';

type Boards = Answer<Api['boards']['$get']>;
export type Board = Boards['boards'][number];

export const SMALL_ID = 'board-small';
export const CHARTS_ID = 'board-charts';
export const CROSSED_ID = 'board-crossed';
export const WAITING_ID = 'board-waiting';
export const OWN_ID = 'board-own';

const SMALL: readonly BoardComponent[] = [
  buildText({ id: 'text', title: 'Affiche', text: 'Qui bosse vraiment dans cette famille ?' }),
  buildNumber({ id: 'number', slider: { dimension: 'day', mode: 'until' } }),
  buildLight({ id: 'light', title: 'Objectifs' }),
  buildShares({ id: 'shares', by: 'task', title: 'Les parts' }),
  buildBars({ id: 'bars', title: 'Les barres', color: 'limit' }),
  buildLine({ id: 'line', title: 'La course', slider: { dimension: 'day', mode: 'until' } }),
];

const CHARTS: readonly BoardComponent[] = [
  buildShares({ id: 'shares', by: 'member', cells: 1 }),
  buildBars({ id: 'bars', x: 'weekday', color: 'limit' }),
  buildLine({ id: 'line', slider: { dimension: 'day', mode: 'until' } }),
  buildBubbles({ id: 'bubbles' }),
  buildNumber({ id: 'number', title: '' }),
];

const CROSSED: readonly BoardComponent[] = [
  buildCrossing({ id: 'heat', title: 'La chaleur', slider: { dimension: 'day', mode: 'only' } }),
  buildCrossing({ id: 'relief', kind: 'bars-3d', x: 'weekday', title: 'Le relief' }),
  buildBars({ id: 'bars', y: 'goal-share', title: 'Les objectifs' }),
  buildLight({
    id: 'light',
    title: 'Voyant',
    filters: [{ dimension: 'member', values: ['gone'] }],
  }),
  buildText({ id: 'text', title: 'Mot', text: 'Au travail', isPoster: false }),
];

const content = (name: string, components: readonly BoardComponent[]): BoardContent => ({
  name,
  components: [...components],
});

const published = (id: string, name: string, components: readonly BoardComponent[]): Board => ({
  id,
  author: { memberId: memberIdAt(1), pseudo: pseudoAt(1) },
  published: content(name, components),
  waiting: null,
  draft: null,
  isLastVersionRefused: false,
});

export const BOARDS: Boards = {
  boards: [
    published(SMALL_ID, 'Le point du matin', SMALL),
    published(CHARTS_ID, 'Les courbes', CHARTS),
    published(CROSSED_ID, 'Les reliefs', CROSSED),
    {
      ...published(WAITING_ID, 'Le film du mois', SMALL),
      waiting: { versionId: 'version-1', content: content('Qui dort encore ?', SMALL) },
    },
    {
      id: OWN_ID,
      author: { memberId: VIEWER.id, pseudo: VIEWER.pseudo },
      published: content('Mon tableau publié', SMALL),
      waiting: null,
      draft: content('Mon brouillon', SMALL),
      isLastVersionRefused: true,
    },
    ...times(9, (index) =>
      published(`board-${String(index)}`, `Tableau ${String(index + 1)}`, CHARTS),
    ),
  ],
  members: [
    ...times(12, (index) => ({ id: memberIdAt(index), pseudo: pseudoAt(index), goalPoints: 600 })),
  ],
};

export const OWN_BOARD: Board = {
  id: OWN_ID,
  author: { memberId: VIEWER.id, pseudo: VIEWER.pseudo },
  published: null,
  waiting: null,
  draft: content('Mon brouillon', SMALL),
  isLastVersionRefused: false,
};

export const FRESH_BOARD: Board = { ...OWN_BOARD, draft: content('Mon brouillon', []) };

export const WIDE_BOARD: Board = {
  ...OWN_BOARD,
  draft: content('Mon brouillon', [
    buildBubbles({ id: 'bubbles' }),
    buildCrossing({ id: 'heat' }),
    buildCrossing({ id: 'relief', kind: 'bars-3d', x: 'weekday' }),
  ]),
};
