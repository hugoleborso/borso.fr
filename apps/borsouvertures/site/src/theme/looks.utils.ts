import { type CoachCharacterId, isCoachCharacterId } from '@/coach/coach-character.core';

export type LookId = 'arcade' | 'stickers' | 'veillee' | 'grenadine';
export type StoredCoachCharacter = CoachCharacterId | 'look';
export type LookSchemes = 'dark' | 'light-and-dark';

export interface Look {
  id: LookId;
  nameKey: `looks.name.${LookId}`;
  ideaKey: `looks.idea.${LookId}`;
  characterId: CoachCharacterId;
  pawnUrl: string;
  schemes: LookSchemes;
  lightThemeColour: string;
  darkThemeColour: string;
}

export const DEFAULT_LOOK_ID: LookId = 'veillee';

const LOOK_BY_ID: Record<LookId, Look> = {
  veillee: {
    id: 'veillee',
    nameKey: 'looks.name.veillee',
    ideaKey: 'looks.idea.veillee',
    characterId: 'flame',
    pawnUrl: '/pawns/veillee.svg',
    schemes: 'dark',
    lightThemeColour: '#123a30',
    darkThemeColour: '#123a30',
  },
  arcade: {
    id: 'arcade',
    nameKey: 'looks.name.arcade',
    ideaKey: 'looks.idea.arcade',
    characterId: 'fighter',
    pawnUrl: '/pawns/arcade.svg',
    schemes: 'dark',
    lightThemeColour: '#2b1147',
    darkThemeColour: '#2b1147',
  },
  stickers: {
    id: 'stickers',
    nameKey: 'looks.name.stickers',
    ideaKey: 'looks.idea.stickers',
    characterId: 'crown',
    pawnUrl: '/pawns/stickers.svg',
    schemes: 'light-and-dark',
    lightThemeColour: '#d8ccff',
    darkThemeColour: '#1b1a63',
  },
  grenadine: {
    id: 'grenadine',
    nameKey: 'looks.name.grenadine',
    ideaKey: 'looks.idea.grenadine',
    characterId: 'grenadine',
    pawnUrl: '/pawns/grenadine.svg',
    schemes: 'light-and-dark',
    lightThemeColour: '#ffa9cf',
    darkThemeColour: '#4a0424',
  },
};

export const LOOKS: readonly Look[] = Object.values(LOOK_BY_ID);

export function isLookId(value: unknown): value is LookId {
  return typeof value === 'string' && Object.hasOwn(LOOK_BY_ID, value);
}

export function isStoredCoachCharacter(value: unknown): value is StoredCoachCharacter {
  return value === 'look' || isCoachCharacterId(value);
}

// @FollowsBlueprint utils-pure-module
export function getLook(id: LookId): Look {
  return LOOK_BY_ID[id];
}

export function selectCoachCharacterId(
  stored: StoredCoachCharacter,
  lookId: LookId,
): CoachCharacterId {
  return stored === 'look' ? LOOK_BY_ID[lookId].characterId : stored;
}

export function selectStoredCoachCharacter(
  chosen: CoachCharacterId,
  lookId: LookId,
): StoredCoachCharacter {
  return chosen === LOOK_BY_ID[lookId].characterId ? 'look' : chosen;
}
