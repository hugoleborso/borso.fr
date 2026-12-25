import type { BoardData, BoardFact } from '@site/lib/board-data/board-facts.core';

// @FollowsBlueprint test-fixtures-object-mother
export function buildFact(overrides: Partial<BoardFact> = {}): BoardFact {
  return {
    points: 10,
    day: '2027-01-05',
    weekday: '2',
    hour: '9',
    member: 'moustache',
    task: 'garage',
    limit: 'daily',
    proof: 'without',
    proposer: 'moustache',
    ...overrides,
  };
}

export function buildBoardData(overrides: Partial<BoardData> = {}): BoardData {
  return {
    facts: [],
    days: ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05'],
    members: [
      { id: 'moustache', pseudo: 'Moustache', goalPoints: 100 },
      { id: 'pantoufle', pseudo: 'Pantoufle', goalPoints: 60 },
      { id: 'tondeuse', pseudo: 'Tondeuse', goalPoints: null },
    ],
    tasks: [
      { id: 'garage', title: 'Trier le garage' },
      { id: 'bedtime', title: 'Se coucher avant 23 h' },
    ],
    ...overrides,
  };
}
