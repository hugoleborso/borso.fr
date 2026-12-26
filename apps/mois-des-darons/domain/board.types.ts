export const DIMENSIONS = [
  'day',
  'weekday',
  'hour',
  'member',
  'task',
  'limit',
  'proof',
  'proposer',
] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export const TIME_DIMENSIONS = ['day', 'weekday', 'hour'] as const satisfies readonly Dimension[];

export const MEASURES = [
  'points',
  'successes',
  'goal-share',
  'points-per-success',
  'members',
  'tasks',
  'active-days',
] as const;
export type Measure = (typeof MEASURES)[number];

export const ADDITIVE_MEASURES = ['points', 'successes'] as const satisfies readonly Measure[];

export const COMPARISONS = ['>=', '<=', '='] as const;
export const SLIDER_MODES = ['until', 'only'] as const;
const ONE_CELL = 1;
const CELLS_OF_A_BAND = 2;
const CELLS_OF_A_SQUARE = 4;
export const COMPONENT_CELLS = [ONE_CELL, CELLS_OF_A_BAND, CELLS_OF_A_SQUARE] as const;
export const CROSSING_KINDS = ['heat', 'bars-3d'] as const;
export const VERSION_OUTCOMES = ['accepted', 'refused', 'replaced'] as const;

export type ComponentCells = (typeof COMPONENT_CELLS)[number];
export type VersionOutcome = (typeof VERSION_OUTCOMES)[number];

export interface BoardFilter {
  readonly dimension: Dimension;
  readonly values: readonly string[];
}

export interface BoardSlider {
  readonly dimension: Dimension;
  readonly mode: (typeof SLIDER_MODES)[number];
}

export interface BoardSlice {
  readonly filters: readonly BoardFilter[];
  readonly slider: BoardSlider | null;
}

interface ComponentFrame {
  readonly id: string;
  readonly title: string;
  readonly cells: ComponentCells;
}

interface TextComponent extends ComponentFrame {
  readonly kind: 'text';
  readonly text: string;
  readonly isPoster: boolean;
}

interface NumberComponent extends ComponentFrame, BoardSlice {
  readonly kind: 'number';
  readonly measure: Measure;
}

interface LightComponent extends ComponentFrame, BoardSlice {
  readonly kind: 'light';
  readonly measure: Measure;
  readonly comparison: (typeof COMPARISONS)[number];
  readonly threshold: number;
  readonly onText: string;
  readonly offText: string;
}

interface SharesComponent extends ComponentFrame, BoardSlice {
  readonly kind: 'shares';
  readonly by: Dimension;
  readonly measure: (typeof ADDITIVE_MEASURES)[number];
}

export interface BarsComponent extends ComponentFrame, BoardSlice {
  readonly kind: 'bars';
  readonly x: Dimension;
  readonly y: Measure;
  readonly color: Dimension | null;
  readonly isCumulative: boolean;
}

interface LineComponent extends ComponentFrame, BoardSlice {
  readonly kind: 'line';
  readonly x: (typeof TIME_DIMENSIONS)[number];
  readonly y: Measure;
  readonly color: Dimension | null;
  readonly isCumulative: boolean;
}

interface BubblesComponent extends ComponentFrame, BoardSlice {
  readonly kind: 'bubbles';
  readonly by: Dimension;
  readonly x: Measure;
  readonly y: Measure;
  readonly size: Measure;
}

interface CrossingComponent extends ComponentFrame, BoardSlice {
  readonly kind: (typeof CROSSING_KINDS)[number];
  readonly x: Dimension;
  readonly y: Dimension;
  readonly measure: Measure;
}

// @FollowsBlueprint domain-types-module
export type BoardComponent =
  | TextComponent
  | NumberComponent
  | LightComponent
  | SharesComponent
  | BarsComponent
  | LineComponent
  | BubblesComponent
  | CrossingComponent;

export interface BoardContent {
  readonly name: string;
  readonly components: readonly BoardComponent[];
}
