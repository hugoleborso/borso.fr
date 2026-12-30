import type { CompetitionPhase } from '@domain/competition.types';
import type { ScreenName } from '../../lib/navigation.core';

const TEAM_ADDRESS_NAME = 'equipe';

export type MeView = 'me' | 'team' | 'assistant';
export type MePanel = Exclude<MeView, 'me'>;

interface OpenedPlace {
  readonly screen: ScreenName;
  readonly view: string | null;
}

// @FollowsBlueprint core-view-intent
export function parseMeView({ screen, view }: OpenedPlace, isAdmin: boolean): MeView {
  if (screen === 'assistant') return 'assistant';
  return isAdmin && view === TEAM_ADDRESS_NAME ? 'team' : 'me';
}

const PLACE_BY_VIEW = {
  me: { screen: 'me', view: null },
  team: { screen: 'me', view: TEAM_ADDRESS_NAME },
  assistant: { screen: 'assistant', view: null },
} as const satisfies Readonly<Record<MeView, OpenedPlace>>;

export function selectMePlace(view: MeView): (typeof PLACE_BY_VIEW)[MeView] {
  return PLACE_BY_VIEW[view];
}

export function selectPanelBesideMe(view: MeView, isAdmin: boolean): MePanel {
  if (view !== 'me') return view;
  return isAdmin ? 'team' : 'assistant';
}

export function canBeAlerted(isAdmin: boolean, phase: CompetitionPhase): boolean {
  return isAdmin && phase !== 'over';
}
