export type CoachCharacterId = 'fighter' | 'crown' | 'flame' | 'grenadine';

interface CoachCharacter {
  id: CoachCharacterId;
  name: string;
  personalityKey: `coach.character.${CoachCharacterId}`;
}

// @FollowsBlueprint satisfies-over-assertion
export const COACH_CHARACTERS = {
  fighter: { id: 'fighter', name: 'Bagarre', personalityKey: 'coach.character.fighter' },
  crown: { id: 'crown', name: 'Majesté', personalityKey: 'coach.character.crown' },
  flame: { id: 'flame', name: 'Braise', personalityKey: 'coach.character.flame' },
  grenadine: {
    id: 'grenadine',
    name: 'Grenadine',
    personalityKey: 'coach.character.grenadine',
  },
} as const satisfies Record<CoachCharacterId, CoachCharacter>;

export const DEFAULT_COACH_CHARACTER_ID: CoachCharacterId = 'flame';

export function isCoachCharacterId(value: unknown): value is CoachCharacterId {
  return typeof value === 'string' && Object.hasOwn(COACH_CHARACTERS, value);
}
