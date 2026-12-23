import { describe, expect, it } from 'vitest';
import { buildScoredSuccess } from '../../../test/standings-utils';
import { selectRecords, type StandingsRecord } from './records.core';
import type { ScoredSuccess } from './scored-success.core';

const PAPA = 'Papa Poule';
const MAMIE = 'Mamie Gâteau';
const TONTON = 'Tonton Bricole';

function findRecord(
  kind: StandingsRecord['kind'],
  successes: readonly ScoredSuccess[],
): StandingsRecord | undefined {
  return selectRecords(successes).find((record) => record.kind === kind);
}

function declareOnDays(pseudo: string, days: readonly string[]): readonly ScoredSuccess[] {
  return days.map((day) => buildScoredSuccess({ pseudo, day }));
}

// @FollowsBlueprint test-pure-unit
describe('selectRecords', () => {
  it('has no record while nobody has a valid success', () => {
    expect(selectRecords([])).toEqual([]);
  });

  it('gives the six records from the first success on', () => {
    const garage = { id: 'Trier le garage', name: 'Trier le garage' };
    const papa = { id: PAPA, name: PAPA };
    expect(selectRecords([buildScoredSuccess()])).toStrictEqual([
      { kind: 'most-done-task', holder: garage, value: 1, sharedWith: 0 },
      { kind: 'rarest-task', holder: garage, value: 1, sharedWith: 0 },
      { kind: 'best-ratio-task', holder: garage, value: 10, sharedWith: 0 },
      { kind: 'longest-streak', holder: papa, value: 1, sharedWith: 0 },
      { kind: 'most-varied-member', holder: papa, value: 1, sharedWith: 0 },
      { kind: 'biggest-day', holder: papa, value: 10, day: '2027-01-12', sharedWith: 0 },
    ]);
  });
});

describe('the most done and the rarest task', () => {
  const successes = [
    buildScoredSuccess({ title: 'Vider le lave-vaisselle' }),
    buildScoredSuccess({ title: 'Vider le lave-vaisselle' }),
    buildScoredSuccess({ title: 'Vider le lave-vaisselle' }),
    buildScoredSuccess({ title: 'Trier le garage' }),
    buildScoredSuccess({ title: 'Trier le garage' }),
    buildScoredSuccess({ title: 'Purger le radiateur' }),
  ];

  it('count the successes of each task', () => {
    expect(findRecord('most-done-task', successes)).toMatchObject({
      holder: { name: 'Vider le lave-vaisselle' },
      value: 3,
      sharedWith: 0,
    });
    expect(findRecord('rarest-task', successes)).toMatchObject({
      holder: { name: 'Purger le radiateur' },
      value: 1,
      sharedWith: 0,
    });
  });

  it('name the first task in French alphabetical order and count the others that share it', () => {
    const tied = [
      buildScoredSuccess({ title: 'Trier le garage' }),
      buildScoredSuccess({ title: 'Faire les courses' }),
      buildScoredSuccess({ title: 'Éplucher les factures' }),
    ];
    for (const kind of ['most-done-task', 'rarest-task'] as const) {
      expect(findRecord(kind, tied)).toMatchObject({
        holder: { name: 'Éplucher les factures' },
        value: 1,
        sharedWith: 2,
      });
    }
  });

  it('appear once each when tasks and members are tied', () => {
    const tied = [
      buildScoredSuccess({ title: 'Trier le garage', pseudo: PAPA }),
      buildScoredSuccess({ title: 'Faire les courses', pseudo: MAMIE }),
    ];
    expect(selectRecords(tied).map((record) => record.kind)).toEqual([
      'most-done-task',
      'rarest-task',
      'best-ratio-task',
      'longest-streak',
      'most-varied-member',
      'biggest-day',
    ]);
  });

  it('keep apart two tasks with one title, and name the same one whatever the order', () => {
    const first = buildScoredSuccess({ taskId: 'task-1' });
    const second = buildScoredSuccess({ taskId: 'task-2' });
    const expected = { holder: { id: 'task-1' }, value: 1, sharedWith: 1 };
    expect(findRecord('most-done-task', [first, second])).toMatchObject(expected);
    expect(findRecord('most-done-task', [second, first])).toMatchObject(expected);
  });
});

describe('the best ratio', () => {
  it('divides the points of a task by the members who did it, each counted once', () => {
    const successes = [
      buildScoredSuccess({ title: 'Changer les pneus', points: 40, pseudo: PAPA }),
      buildScoredSuccess({ title: 'Changer les pneus', points: 40, pseudo: MAMIE }),
      buildScoredSuccess({ title: 'Trier le garage', points: 25, pseudo: PAPA }),
      buildScoredSuccess({ title: 'Trier le garage', points: 25, pseudo: PAPA }),
    ];
    expect(findRecord('best-ratio-task', successes)).toMatchObject({
      holder: { name: 'Trier le garage' },
      value: 25,
      sharedWith: 0,
    });
  });

  it('is shared by two tasks whose ratio is equal from different points', () => {
    const successes = [
      buildScoredSuccess({ title: 'Trier le garage', points: 20, pseudo: PAPA }),
      buildScoredSuccess({ title: 'Changer les pneus', points: 40, pseudo: PAPA }),
      buildScoredSuccess({ title: 'Changer les pneus', points: 40, pseudo: MAMIE }),
    ];
    expect(findRecord('best-ratio-task', successes)).toMatchObject({
      holder: { name: 'Changer les pneus' },
      value: 20,
      sharedWith: 1,
    });
  });
});

describe('the longest streak', () => {
  it('counts consecutive days, a day with two successes once, and stops at a gap', () => {
    const successes = [
      ...declareOnDays(PAPA, ['2027-01-07', '2027-01-05', '2027-01-06', '2027-01-06']),
      ...declareOnDays(PAPA, ['2027-01-01', '2027-01-02']),
      ...declareOnDays(MAMIE, ['2027-01-01', '2027-01-03', '2027-01-05', '2027-01-07']),
    ];
    expect(findRecord('longest-streak', successes)).toMatchObject({
      holder: { name: PAPA },
      value: 3,
      sharedWith: 0,
    });
  });

  it('names the first member in alphabetical order when two have one as long', () => {
    const successes = [
      ...declareOnDays(PAPA, ['2027-01-05', '2027-01-06']),
      ...declareOnDays(MAMIE, ['2027-01-11', '2027-01-12']),
    ];
    expect(findRecord('longest-streak', successes)).toMatchObject({
      holder: { name: MAMIE },
      value: 2,
      sharedWith: 1,
    });
  });
});

describe('the most varied member', () => {
  it('counts distinct tasks, not successes', () => {
    const successes = [
      buildScoredSuccess({ pseudo: PAPA, title: 'Trier le garage' }),
      buildScoredSuccess({ pseudo: PAPA, title: 'Trier le garage' }),
      buildScoredSuccess({ pseudo: PAPA, title: 'Trier le garage' }),
      buildScoredSuccess({ pseudo: TONTON, title: 'Trier le garage' }),
      buildScoredSuccess({ pseudo: TONTON, title: 'Changer les pneus' }),
    ];
    expect(findRecord('most-varied-member', successes)).toMatchObject({
      holder: { name: TONTON },
      value: 2,
      sharedWith: 0,
    });
  });

  it('names the first member in alphabetical order when two did as many', () => {
    const successes = [buildScoredSuccess({ pseudo: PAPA }), buildScoredSuccess({ pseudo: MAMIE })];
    expect(findRecord('most-varied-member', successes)).toMatchObject({
      holder: { name: MAMIE },
      value: 1,
      sharedWith: 1,
    });
  });
});

describe('the biggest day', () => {
  it('adds the points of one member on one day', () => {
    const successes = [
      buildScoredSuccess({ pseudo: PAPA, points: 30, day: '2027-01-05' }),
      buildScoredSuccess({ pseudo: MAMIE, points: 20, day: '2027-01-08' }),
      buildScoredSuccess({ pseudo: PAPA, points: 5, day: '2027-01-08' }),
      buildScoredSuccess({ pseudo: MAMIE, points: 15, day: '2027-01-08' }),
    ];
    expect(findRecord('biggest-day', successes)).toMatchObject({
      holder: { name: MAMIE },
      value: 35,
      day: '2027-01-08',
      sharedWith: 0,
    });
  });

  it('keeps the earliest of two equal days of one member, who shares it with nobody', () => {
    const successes = declareOnDays(PAPA, ['2027-01-09', '2027-01-05', '2027-01-07']);
    expect(findRecord('biggest-day', successes)).toMatchObject({
      day: '2027-01-05',
      sharedWith: 0,
    });
  });

  it('names the first member in alphabetical order and counts each other member once', () => {
    const successes = [
      ...declareOnDays(PAPA, ['2027-01-02', '2027-01-03']),
      ...declareOnDays(TONTON, ['2027-01-01']),
      ...declareOnDays(MAMIE, ['2027-01-09']),
    ];
    expect(findRecord('biggest-day', successes)).toMatchObject({
      holder: { name: MAMIE },
      day: '2027-01-09',
      sharedWith: 2,
    });
  });
});
