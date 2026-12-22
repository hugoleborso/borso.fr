import { shiftCalendarDay } from '@domain/calendar-day.core';
import { describe, expect, it } from 'vitest';
import { SKILLS } from '@/ratings/card-skill.core';
import { buildReviewEvent } from '@/review/review.test-utils';
import type { CardState } from '@/review/scheduler.core';
import {
  countWaitingBlunders,
  findNextMission,
  type MissionInput,
  projectMissions,
  selectEventsBefore,
  selectMissionSkills,
} from './mission.core';

const TODAY = '2026-03-10';
const YESTERDAY = '2026-03-09';

function buildState(cardId: string, dueAt: string): CardState {
  return { cardId, dueAt, stability: 1, difficulty: 1, lapses: 0 };
}

function buildInput(overrides: Partial<MissionInput> = {}): MissionInput {
  return {
    events: [],
    foundOnReturn: null,
    statesBeforeToday: new Map(),
    ratingByCardId: new Map(),
    blunderCards: [],
    availableSkills: SKILLS,
    today: TODAY,
    utcOffsetMinutes: 0,
    now: new Date('2026-03-10T12:00:00.000Z'),
    ...overrides,
  };
}

function buildStates(states: readonly CardState[]) {
  return new Map(states.map((state) => [state.cardId, state]));
}

function buildBlunders(count: number, foundOn = YESTERDAY) {
  return Array.from({ length: count }, (_unused, index) => ({
    cardId: `blunder:g${index}`,
    foundOn,
  }));
}

function answerOn(day: string, cardId: string, sequence = 1) {
  return buildReviewEvent(sequence, cardId, `${day}T08:00:00.000Z`);
}

// @FollowsBlueprint test-pure-unit
describe('selectEventsBefore', () => {
  it('drops the answers of today', () => {
    const past = answerOn(YESTERDAY, 'word:a');
    expect(selectEventsBefore([past, answerOn(TODAY, 'word:b')], TODAY)).toEqual([past]);
  });
});

describe('countWaitingBlunders', () => {
  it('counts the blunders found before today that were never replayed or are due', () => {
    const statesBeforeToday = buildStates([
      buildState('blunder:g0', '2026-03-10T23:00:00.000Z'),
      buildState('blunder:g1', '2026-03-11T00:00:00.000Z'),
      buildState('blunder:g2', '2026-03-12T08:00:00.000Z'),
    ]);
    const blunderCards = [...buildBlunders(4), { cardId: 'blunder:new', foundOn: TODAY }];
    expect(countWaitingBlunders(buildInput({ statesBeforeToday, blunderCards }))).toBe(2);
    const inParis = buildInput({ statesBeforeToday, blunderCards, utcOffsetMinutes: 60 });
    expect(countWaitingBlunders(inParis)).toBe(1);
  });
});

describe('selectMissionSkills', () => {
  it('gives three skills other than blunders to a new reader', () => {
    expect(selectMissionSkills(buildInput({ today: '2026-03-12' }))).toEqual([
      'strategy',
      'tactics',
      'endgames',
    ]);
  });

  it('starts with the blunders once three are waiting', () => {
    const [first] = selectMissionSkills(buildInput({ blunderCards: buildBlunders(3) }));
    expect(first).toBe('blunders');
    const two = selectMissionSkills(buildInput({ blunderCards: buildBlunders(2) }));
    expect(two).not.toContain('blunders');
  });

  it('leaves the blunders out when the application cannot ask them', () => {
    const skills = selectMissionSkills(
      buildInput({ blunderCards: buildBlunders(9), availableSkills: ['words', 'vision'] }),
    );
    expect(skills.toSorted()).toEqual(['vision', 'words']);
  });

  it('puts the skill with the most due cards next, once', () => {
    const statesBeforeToday = buildStates([
      buildState('vision:a', '2026-03-10T08:00:00.000Z'),
      buildState('word:a', '2026-03-09T08:00:00.000Z'),
      buildState('word:b', '2026-03-10T08:00:00.000Z'),
      buildState('tactic:a', '2026-03-11T08:00:00.000Z'),
      buildState('tactic:b', '2026-03-11T08:00:00.000Z'),
      buildState('tactic:c', '2026-03-12T08:00:00.000Z'),
      buildState('trap:a', '2026-03-09T08:00:00.000Z'),
      buildState('trap:b', '2026-03-09T08:00:00.000Z'),
      buildState('trap:c', '2026-03-09T08:00:00.000Z'),
    ]);
    const skills = selectMissionSkills(
      buildInput({ statesBeforeToday, blunderCards: buildBlunders(3) }),
    );
    expect(skills.slice(0, 2)).toEqual(['blunders', 'words']);
    expect(skills).toHaveLength(3);
    expect(new Set(skills).size).toBe(3);
  });

  it('counts the due cards rather than following the order of the skills', () => {
    const statesBeforeToday = buildStates([
      buildState('word:a', '2026-03-09T08:00:00.000Z'),
      buildState('vision:a', '2026-03-09T08:00:00.000Z'),
      buildState('vision:b', '2026-03-09T08:00:00.000Z'),
    ]);
    expect(selectMissionSkills(buildInput({ statesBeforeToday }))[0]).toBe('vision');
  });

  it('forgets the due cards that left the content, once the cards of their skill are known', () => {
    const due = '2026-03-09T08:00:00.000Z';
    const statesBeforeToday = buildStates([
      buildState('strategy:removed-one', due),
      buildState('strategy:removed-two', due),
      buildState('vision:a', due),
    ]);
    const [firstWhileUnknown] = selectMissionSkills(
      buildInput({ statesBeforeToday, ratingByCardId: new Map([['vision:a', 1200]]) }),
    );
    expect(firstWhileUnknown).toBe('strategy');
    const ratingByCardId = new Map([
      ['strategy:kept', 1200],
      ['vision:a', 1200],
    ]);
    expect(selectMissionSkills(buildInput({ statesBeforeToday, ratingByCardId }))[0]).toBe(
      'vision',
    );
  });

  it('rotates among the skills he neglected most', () => {
    const events = [
      answerOn('2026-03-09', 'tactic:a', 1),
      answerOn('2026-03-09', 'endgame:a', 2),
      answerOn('2026-03-09', 'trap:a', 3),
      answerOn('2026-03-01', 'pattern:a', 4),
      answerOn('2026-03-02', 'strategy:a', 5),
      answerOn('2026-03-03', 'word:a', 6),
      answerOn('2026-03-09', 'word:old', 7),
      answerOn('2026-03-04', 'vision:a', 8),
    ];
    const seen = Array.from({ length: 5 }, (_unused, index) =>
      selectMissionSkills(
        buildInput({ events, today: shiftCalendarDay('2026-03-10', index) }),
      ).toSorted(),
    );
    expect(new Set(seen.flat())).toEqual(
      new Set(['reflex', 'patterns', 'strategy', 'vision', 'tactics']),
    );
    expect(new Set(seen.map((skills) => skills.join())).size).toBe(5);
  });

  it.each([
    ['2026-03-07', 'recalled', 'words'],
    ['2026-03-07', 'missed', 'tactics'],
    ['2026-03-01', 'missed', 'tactics'],
    ['2026-02-27', 'missed', 'words'],
  ] as const)(
    'weighs ten rating points as one neglected day, words last seen %s and tactics %s yesterday',
    (wordsDay, tacticsOutcome, expected) => {
      const events = Array.from({ length: 5 }, (_unused, index) => [
        answerOn(wordsDay, `word:w${index}`, index),
        { ...answerOn(YESTERDAY, `tactic:t${index}`, index + 10), outcome: tacticsOutcome },
      ]).flat();
      const input = buildInput({
        events,
        statesBeforeToday: buildStates([buildState('vision:a', '2026-03-10T08:00:00.000Z')]),
        blunderCards: buildBlunders(3),
        availableSkills: ['blunders', 'vision', 'tactics', 'words'],
        ratingByCardId: new Map(events.map((event) => [event.cardId, 1200])),
      });
      expect(selectMissionSkills(input)).toEqual(['blunders', 'vision', expected]);
    },
  );

  it('never moves during the day because he answered', () => {
    const past = [answerOn('2026-03-05', 'word:a', 1), answerOn(YESTERDAY, 'tactic:a', 2)];
    const today = SKILLS.map((skill, index) =>
      answerOn(TODAY, `${skill === 'words' ? 'word' : 'vision'}:t${index}`, index + 10),
    );
    const before = selectMissionSkills(buildInput({ events: past }));
    const after = selectMissionSkills(buildInput({ events: [...past, ...today] }));
    expect(after).toEqual(before);
  });
});

describe('projectMissions', () => {
  it('counts each card recalled today once, up to the target', () => {
    const answers = Array.from({ length: 9 }, (_unused, index) =>
      answerOn(TODAY, `word:w${index}`, index),
    );
    const input = buildInput({
      availableSkills: ['words', 'vision'],
      events: [
        ...answers,
        answerOn(TODAY, 'vision:a', 20),
        answerOn(TODAY, 'vision:a', 21),
        answerOn(YESTERDAY, 'vision:b', 22),
      ],
    });
    const missions = projectMissions(input);
    expect(missions.toSorted((left, right) => left.targetCount - right.targetCount)).toEqual([
      { skill: 'words', targetCount: 8, doneCount: 8, isDone: true },
      { skill: 'vision', targetCount: 10, doneCount: 1, isDone: false },
    ]);
    expect(findNextMission(missions)?.skill).toBe('vision');
  });

  it('moves on a recalled card only, once when it was missed first', () => {
    const missed = (cardId: string, sequence: number) =>
      ({ ...answerOn(TODAY, cardId, sequence), outcome: 'missed' }) as const;
    const input = buildInput({
      availableSkills: ['words'],
      events: [
        missed('word:a', 1),
        missed('word:b', 2),
        answerOn(TODAY, 'word:b', 3),
        answerOn(TODAY, 'word:c', 4),
        missed('word:c', 5),
      ],
    });
    expect(projectMissions(input)).toEqual([
      { skill: 'words', targetCount: 8, doneCount: 2, isDone: false },
    ]);
  });

  it('adds the cards found on their return today, each card once', () => {
    const readDoneCount = (day: string) => {
      const [mission] = projectMissions(
        buildInput({
          availableSkills: ['words'],
          events: [answerOn(TODAY, 'word:a')],
          foundOnReturn: { day, cardIds: ['word:a', 'word:b', 'vision:a'] },
        }),
      );
      return mission?.doneCount;
    };
    expect(readDoneCount(TODAY)).toBe(2);
    expect(readDoneCount(YESTERDAY)).toBe(1);
  });

  it('has no next mission once all are done', () => {
    expect(
      findNextMission([{ skill: 'words', targetCount: 8, doneCount: 8, isDone: true }]),
    ).toBeNull();
  });
});
