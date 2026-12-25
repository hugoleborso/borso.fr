import { describe, expect, it } from 'vitest';
import {
  composeStandingsViewName,
  parseStandingsView,
  selectPanelBesideRanking,
  selectViewLabelKey,
  STANDINGS_VIEWS,
} from './standings-view.core';

// @FollowsBlueprint test-pure-unit
describe('parseStandingsView', () => {
  it.each(STANDINGS_VIEWS)('reads back the address it wrote for %s', (view) => {
    expect(parseStandingsView(composeStandingsViewName(view))).toBe(view);
  });

  it('names the calendar in the address', () => {
    expect(composeStandingsViewName('days')).toBe('jours');
  });

  it('opens the ranking for a view it does not know', () => {
    expect(parseStandingsView('au-vote')).toBe('ranking');
  });
});

describe('selectPanelBesideRanking', () => {
  it('shows the calendar beside the ranking until another panel is picked', () => {
    expect(selectPanelBesideRanking('ranking')).toBe('days');
    expect(selectPanelBesideRanking('race')).toBe('race');
  });
});

describe('selectViewLabelKey', () => {
  it('names each view', () => {
    expect(STANDINGS_VIEWS.map(selectViewLabelKey)).toEqual([
      'standings.ranking',
      'standings.days',
      'standings.race',
      'standings.records',
      'screen.boards',
    ]);
  });
});
