/** @Feature sessions */

export type StageTab = 'stage' | 'gear' | 'channels';

export type StageLayout = 'alone' | 'beside';

export interface GearStageBoardFacts {
  readonly pickedTab: StageTab;
  readonly isStageAlone: boolean;
  readonly selectedItem: object | null;
  readonly isCardOnlyFullScreen: boolean;
}

export interface GearStageBoardView {
  readonly tab: StageTab;
  readonly layout: StageLayout;
  readonly isCardOnPage: boolean;
  readonly isStageShown: boolean;
  readonly isColumnShown: boolean;
  readonly isFillingScreen: boolean;
  readonly isFittingScreen: boolean;
}

const LEADING_TAB_BY_LAYOUT = {
  alone: 'stage',
  beside: 'gear',
} as const satisfies Readonly<Record<StageLayout, StageTab>>;

// @FollowsBlueprint core-view-projection
export function describeGearStageBoard(facts: GearStageBoardFacts): GearStageBoardView {
  const { pickedTab, isStageAlone } = facts;
  const layout = isStageAlone ? 'alone' : 'beside';
  const tab = pickedTab === 'stage' ? LEADING_TAB_BY_LAYOUT[layout] : pickedTab;
  const isCardOnPage = facts.selectedItem !== null && !facts.isCardOnlyFullScreen;
  const isStageShown = isCardOnPage || tab === LEADING_TAB_BY_LAYOUT[layout];
  return {
    tab,
    layout,
    isCardOnPage,
    isStageShown,
    isColumnShown: tab !== 'stage',
    isFillingScreen: isStageShown && isStageAlone,
    isFittingScreen: isStageAlone && !isStageShown,
  };
}
