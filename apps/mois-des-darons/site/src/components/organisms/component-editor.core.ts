import {
  canSliderAccumulate,
  canTakeCells,
  isBoardComponentAllowed,
} from '@domain/board-rules.core';
import {
  ADDITIVE_MEASURES,
  type BoardComponent,
  type BoardSlice,
  COMPONENT_CELLS,
  type ComponentCells,
  type Dimension,
  DIMENSIONS,
  type Measure,
  MEASURES,
  TIME_DIMENSIONS,
} from '@domain/board.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import type { IconName } from '../atoms/Icon';
import { type ComponentKind, readSlice, type SettingsPatch } from './component-wishes.core';

const NOTHING = '';

export const KIND_CHOICES = [
  { kind: 'text', icon: 'text', labelKey: 'boards.kind.text' },
  { kind: 'number', icon: 'number', labelKey: 'boards.kind.number' },
  { kind: 'light', icon: 'lit', labelKey: 'boards.kind.light' },
  { kind: 'shares', icon: 'shares', labelKey: 'boards.kind.shares' },
  { kind: 'bars', icon: 'bars', labelKey: 'boards.kind.bars' },
  { kind: 'line', icon: 'line', labelKey: 'boards.kind.line' },
  { kind: 'bubbles', icon: 'bubbles', labelKey: 'boards.kind.bubbles' },
  { kind: 'heat', icon: 'heat', labelKey: 'boards.kind.heat' },
  { kind: 'bars-3d', icon: 'bars-3d', labelKey: 'boards.kind.bars-3d' },
] as const satisfies readonly {
  readonly kind: ComponentKind;
  readonly icon: IconName;
  readonly labelKey: string;
}[];

const SIZE_LABEL_KEY_BY_CELLS = {
  1: 'boards.size.small',
  2: 'boards.size.medium',
  4: 'boards.size.large',
} as const satisfies Readonly<Record<ComponentCells, string>>;

const FIELD_LABEL_KEY = {
  'shares-by': 'boards.field.shares-by',
  'bubbles-by': 'boards.field.bubbles-by',
  x: 'boards.field.x',
  y: 'boards.field.y',
  size: 'boards.field.size',
  color: 'boards.field.color',
  height: 'boards.field.height',
  shown: 'boards.field.shown',
  tested: 'boards.field.tested',
} as const;

export interface SettingNaming {
  readonly nameMeasure: (measure: Measure) => string;
  readonly nameDimension: (dimension: Dimension) => string;
  readonly noColor: string;
}

export interface SettingOption {
  readonly value: string;
  readonly label: string;
  readonly patch: SettingsPatch;
}

export interface SettingField {
  readonly labelKey: (typeof FIELD_LABEL_KEY)[keyof typeof FIELD_LABEL_KEY];
  readonly value: string;
  readonly options: readonly SettingOption[];
}

export type ChartedComponent = Exclude<BoardComponent, { kind: 'text' }>;

export function isKindAvailable(kind: ComponentKind, room: number): boolean {
  return COMPONENT_CELLS.some((cells) => cells <= room && canTakeCells(kind, cells));
}

export function listSizeChoices(kind: ComponentKind, room: number) {
  return COMPONENT_CELLS.map((cells) => ({
    cells,
    labelKey: SIZE_LABEL_KEY_BY_CELLS[cells],
    isDisabled: cells > room || !canTakeCells(kind, cells),
  }));
}

function listColors(component: Extract<BoardComponent, { kind: 'bars' | 'line' }>) {
  return DIMENSIONS.filter((color) => isBoardComponentAllowed({ ...component, color }));
}

const setBy = (dimension: Dimension): SettingsPatch => ({ by: dimension });
const setMeasure = (measure: Measure): SettingsPatch => ({ measure });

// @FollowsBlueprint core-view-projection
export function listSettingFields(
  component: ChartedComponent,
  { nameMeasure, nameDimension, noColor }: SettingNaming,
): readonly SettingField[] {
  const offerMeasures = (
    label: keyof typeof FIELD_LABEL_KEY,
    value: Measure,
    compose: (measure: Measure) => SettingsPatch,
    measures: readonly Measure[] = MEASURES,
  ): SettingField => ({
    labelKey: FIELD_LABEL_KEY[label],
    value,
    options: measures.map((measure) => ({
      value: measure,
      label: nameMeasure(measure),
      patch: compose(measure),
    })),
  });
  const offerDimensions = (
    label: keyof typeof FIELD_LABEL_KEY,
    value: Dimension,
    compose: (dimension: Dimension) => SettingsPatch,
    dimensions: readonly Dimension[] = DIMENSIONS,
  ): SettingField => ({
    labelKey: FIELD_LABEL_KEY[label],
    value,
    options: dimensions.map((dimension) => ({
      value: dimension,
      label: nameDimension(dimension),
      patch: compose(dimension),
    })),
  });

  switch (component.kind) {
    case 'number':
      return [offerMeasures('shown', component.measure, setMeasure)];
    case 'light':
      return [offerMeasures('tested', component.measure, setMeasure)];
    case 'shares':
      return [
        offerDimensions('shares-by', component.by, setBy),
        offerMeasures('size', component.measure, setMeasure, ADDITIVE_MEASURES),
      ];
    case 'bars':
    case 'line': {
      const colors = listColors(component);
      const colorField: SettingField = {
        labelKey: FIELD_LABEL_KEY.color,
        value: component.color ?? NOTHING,
        options: [
          { value: NOTHING, label: noColor, patch: { second: null } },
          ...colors.map((color) => ({
            value: color,
            label: nameDimension(color),
            patch: { second: color },
          })),
        ],
      };
      return [
        offerDimensions(
          'x',
          component.x,
          setBy,
          component.kind === 'line' ? TIME_DIMENSIONS : DIMENSIONS,
        ),
        offerMeasures('y', component.y, setMeasure),
        ...(colors.length === 0 ? [] : [colorField]),
      ];
    }
    case 'bubbles':
      return [
        offerDimensions('bubbles-by', component.by, setBy),
        offerMeasures('x', component.x, (acrossMeasure) => ({ acrossMeasure })),
        offerMeasures('y', component.y, setMeasure),
        offerMeasures('size', component.size, (sizeMeasure) => ({ sizeMeasure })),
      ];
    case 'heat':
    case 'bars-3d':
      return [
        offerDimensions('x', component.x, setBy),
        offerDimensions('y', component.y, (second) => ({ second })),
        offerMeasures(
          component.kind === 'heat' ? 'color' : 'height',
          component.measure,
          setMeasure,
        ),
      ];
  }
}

export function findCumulativeChoice(component: BoardComponent): boolean | null {
  if (component.kind !== 'bars' && component.kind !== 'line') return null;
  const canAccumulate = isBoardComponentAllowed({ ...component, isCumulative: true });
  return canAccumulate ? component.isCumulative : null;
}

const TYPED_THRESHOLD = /^\d+(?:[.,]\d)?$/u;

export function readThreshold(typed: string): number | null {
  const trimmed = typed.trim();
  if (!TYPED_THRESHOLD.test(trimmed)) return null;
  const threshold = Number(trimmed.replace(',', '.'));
  return threshold <= INPUT_BOUNDS.lightThreshold.maximum ? threshold : null;
}

export function writeThreshold(threshold: number): string {
  return String(threshold).replace('.', ',');
}

export function listSliderOptions(
  nameDimension: (dimension: Dimension) => string,
  noSlider: string,
): readonly SettingOption[] {
  return [
    { value: NOTHING, label: noSlider, patch: { slider: null } },
    ...DIMENSIONS.map((dimension) => ({
      value: dimension,
      label: nameDimension(dimension),
      patch: {
        slider: {
          dimension,
          mode: canSliderAccumulate(dimension) ? ('until' as const) : ('only' as const),
        },
      },
    })),
  ];
}

export function readSliderValue({ slider }: Pick<BoardSlice, 'slider'>): string {
  return slider?.dimension ?? NOTHING;
}

export function findSliderMode({ slider }: Pick<BoardSlice, 'slider'>) {
  if (slider === null || !canSliderAccumulate(slider.dimension)) return null;
  return slider;
}

const EDITOR_TABS = ['kind', 'data', 'filters', 'slider'] as const;
export type EditorTab = (typeof EDITOR_TABS)[number];

const TABS_OF_A_TEXT = ['kind', 'data'] as const satisfies readonly EditorTab[];

export function listEditorTabs(component: BoardComponent) {
  const filterCount = readSlice(component).filters.length;
  const labelKeyByTab = {
    kind: 'boards.tab.kind',
    data: 'boards.tab.data',
    filters: filterCount === 0 ? 'boards.tab.filters' : 'boards.tab.filters-count',
    slider: 'boards.tab.slider',
  } as const satisfies Readonly<Record<EditorTab, string>>;
  return (component.kind === 'text' ? TABS_OF_A_TEXT : EDITOR_TABS).map((tab) => ({
    tab,
    labelKey: labelKeyByTab[tab],
    filterCount,
  }));
}

export function selectShownTab(picked: EditorTab, component: BoardComponent): EditorTab {
  const tabs = listEditorTabs(component).map(({ tab }) => tab);
  return tabs.includes(picked) ? picked : 'data';
}
