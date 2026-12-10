import { describe, expect, it } from 'vitest';
import { parseDayPlan } from './day-plan.core';

const TITLE_FIELD = 'titre';
const PLACE_FIELD = 'lieu';

const TODAY = '2026-12-07';
const GENERATED_AT = '2026-12-07T07:17:00+01:00';

const REVIEW = {
  debut: '2026-12-07T14:00:00+01:00',
  [TITLE_FIELD]: 'Revue trimestrielle Atlas',
  prepa: 'second-brain/reunions/2026-12-07-revue-atlas',
  compte: true,
};

function dayPlanFile(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    genere: GENERATED_AT,
    date: TODAY,
    [PLACE_FIELD]: 'Lyon',
    une_ligne: 'Revue Atlas à 14:00',
    reunions: [REVIEW],
    taches: ['a1b2c3d4e5'],
    ...overrides,
  });
}

// @FollowsBlueprint test-pure-unit
describe('parseDayPlan', () => {
  it('reads the French keys of the state into the English shape', () => {
    expect(parseDayPlan(dayPlanFile(), TODAY)).toStrictEqual({
      generatedAt: GENERATED_AT,
      date: TODAY,
      place: 'Lyon',
      meetings: [
        {
          startsAt: '2026-12-07T14:00:00+01:00',
          title: 'Revue trimestrielle Atlas',
          prepPage: 'second-brain/reunions/2026-12-07-revue-atlas',
          matters: true,
        },
      ],
      todoIds: ['a1b2c3d4e5'],
    });
  });

  it('answers no plan when the state is missing, not JSON, undated or of another day', () => {
    expect(parseDayPlan(null, TODAY)).toBeNull();
    expect(parseDayPlan('{', TODAY)).toBeNull();
    expect(parseDayPlan(dayPlanFile({ date: undefined }), TODAY)).toBeNull();
    expect(parseDayPlan(dayPlanFile({ date: 'lundi' }), TODAY)).toBeNull();
    expect(parseDayPlan(dayPlanFile({ date: '2026-12-06' }), TODAY)).toBeNull();
  });

  it('answers no plan when the state does not say when it was written', () => {
    expect(parseDayPlan(dayPlanFile({ genere: undefined }), TODAY)).toBeNull();
    expect(parseDayPlan(dayPlanFile({ genere: '' }), TODAY)).toBeNull();
  });

  it('reads an absent or empty place as none', () => {
    expect(parseDayPlan(dayPlanFile({ [PLACE_FIELD]: undefined }), TODAY)?.place).toBeNull();
    expect(parseDayPlan(dayPlanFile({ [PLACE_FIELD]: '' }), TODAY)?.place).toBeNull();
    expect(parseDayPlan(dayPlanFile({ [PLACE_FIELD]: 3 }), TODAY)?.place).toBeNull();
  });

  it('drops a meeting without a start that carries an offset, or without a title', () => {
    const plan = parseDayPlan(
      dayPlanFile({
        reunions: [
          { ...REVIEW, debut: '2026-12-07T14:00:00' },
          { ...REVIEW, debut: 'cet après-midi' },
          { ...REVIEW, debut: undefined },
          { ...REVIEW, [TITLE_FIELD]: '' },
          { ...REVIEW, [TITLE_FIELD]: undefined },
          'Revue',
          { ...REVIEW, debut: '2026-12-07T13:00:00Z', [TITLE_FIELD]: 'Point équipe' },
        ],
      }),
      TODAY,
    );
    expect(plan?.meetings.map((meeting) => meeting.title)).toStrictEqual(['Point équipe']);
  });

  it('reads a count other than true as not mattering and an empty preparation as none', () => {
    const plan = parseDayPlan(
      dayPlanFile({
        reunions: [
          { ...REVIEW, compte: false, prepa: '' },
          { ...REVIEW, compte: 'true', prepa: undefined },
          { ...REVIEW, compte: undefined, prepa: 4 },
        ],
      }),
      TODAY,
    );
    expect(plan?.meetings.map(({ matters, prepPage }) => ({ matters, prepPage }))).toStrictEqual([
      { matters: false, prepPage: null },
      { matters: false, prepPage: null },
      { matters: false, prepPage: null },
    ]);
  });

  it('keeps the meetings and the todos in the order of the state', () => {
    const plan = parseDayPlan(
      dayPlanFile({
        reunions: [
          REVIEW,
          { ...REVIEW, debut: '2026-12-07T09:30:00+01:00', [TITLE_FIELD]: 'Point' },
        ],
        taches: ['f6a7b8c9d0', 'a1b2c3d4e5'],
      }),
      TODAY,
    );
    expect(plan?.meetings.map((meeting) => meeting.title)).toStrictEqual([
      'Revue trimestrielle Atlas',
      'Point',
    ]);
    expect(plan?.todoIds).toStrictEqual(['f6a7b8c9d0', 'a1b2c3d4e5']);
  });

  it('drops a todo entry that is not text, and reads missing lists as empty', () => {
    expect(
      parseDayPlan(dayPlanFile({ taches: ['a1b2c3d4e5', 7, null, { id: 'x' }] }), TODAY)?.todoIds,
    ).toStrictEqual(['a1b2c3d4e5']);
    expect(
      parseDayPlan(dayPlanFile({ taches: 'a1b2c3d4e5', reunions: undefined }), TODAY),
    ).toMatchObject({ meetings: [], todoIds: [] });
  });
});
