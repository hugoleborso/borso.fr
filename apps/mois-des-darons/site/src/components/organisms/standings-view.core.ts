const ADDRESS_NAME_BY_VIEW = {
  ranking: null,
  days: 'jours',
  race: 'course',
  records: 'records',
  boards: 'tableaux',
} as const;

export type StandingsView = keyof typeof ADDRESS_NAME_BY_VIEW;
export type StandingsPanel = Exclude<StandingsView, 'ranking'>;

export const STANDINGS_PANELS = [
  'days',
  'race',
  'records',
  'boards',
] as const satisfies readonly StandingsPanel[];

export const STANDINGS_VIEWS = [
  'ranking',
  ...STANDINGS_PANELS,
] as const satisfies readonly StandingsView[];

// @FollowsBlueprint core-view-intent
export function parseStandingsView(addressName: string | null): StandingsView {
  return STANDINGS_PANELS.find((view) => ADDRESS_NAME_BY_VIEW[view] === addressName) ?? 'ranking';
}

export function composeStandingsViewName(view: StandingsView): string | null {
  return ADDRESS_NAME_BY_VIEW[view];
}

export function selectPanelBesideRanking(view: StandingsView): StandingsPanel {
  return view === 'ranking' ? 'days' : view;
}

const LABEL_KEY_BY_VIEW = {
  ranking: 'standings.ranking',
  days: 'standings.days',
  race: 'standings.race',
  records: 'standings.records',
  boards: 'screen.boards',
} as const satisfies Readonly<Record<StandingsView, string>>;

export function selectViewLabelKey(view: StandingsView): (typeof LABEL_KEY_BY_VIEW)[StandingsView] {
  return LABEL_KEY_BY_VIEW[view];
}
