/** @Feature concert-registrations */

export interface SearchableRegistration {
  readonly firstName: string;
  readonly email: string;
}

const COMBINING_MARKS = /\p{Diacritic}/gu;

function foldForSearch(text: string): string {
  const withoutAccents = text.normalize('NFD').replaceAll(COMBINING_MARKS, '').trim();
  // Stryker disable next-line MethodExpression: equivalent mutant. The search and the name and email go through this same fold, so folding them all to upper case matches the same registrations.
  return withoutAccents.toLowerCase();
}

function isMatchingNeedle(registration: SearchableRegistration, needle: string): boolean {
  return (
    foldForSearch(registration.firstName).includes(needle) ||
    foldForSearch(registration.email).includes(needle)
  );
}

// @FollowsBlueprint core-view-projection
export function filterRegistrations<TRegistration extends SearchableRegistration>(
  registrations: readonly TRegistration[],
  query: string,
): readonly TRegistration[] {
  const needle = foldForSearch(query);
  if (needle === '') return registrations;
  return registrations.filter((registration) => isMatchingNeedle(registration, needle));
}

export interface DrawableRegistration extends SearchableRegistration {
  readonly drawnAt: string | null;
}

export interface RegistrationsView<TRegistration extends DrawableRegistration> {
  readonly winnerCount: number;
  readonly hasWinners: boolean;
  readonly isWinnersOnly: boolean;
  readonly shown: readonly TRegistration[];
}

export function isWinner(registration: Pick<DrawableRegistration, 'drawnAt'>): boolean {
  return registration.drawnAt !== null;
}

// @FollowsBlueprint core-view-projection
export function selectRegistrationsView<TRegistration extends DrawableRegistration>(
  registrations: readonly TRegistration[],
  query: string,
  isWinnersFilterOn: boolean,
): RegistrationsView<TRegistration> {
  const winners = registrations.filter(isWinner);
  const hasWinners = winners.length > 0;
  const isWinnersOnly = isWinnersFilterOn && hasWinners;
  return {
    winnerCount: winners.length,
    hasWinners,
    isWinnersOnly,
    shown: filterRegistrations(isWinnersOnly ? winners : registrations, query),
  };
}

export type RemovalQuestionKey =
  | 'sessions.registrationRemoveConfirm'
  | 'sessions.registrationWithSongRemoveConfirm';

// @FollowsBlueprint core-decision
export function selectRemovalQuestionKey(registration: {
  readonly wishedSong: object | null;
}): RemovalQuestionKey {
  return registration.wishedSong === null
    ? 'sessions.registrationRemoveConfirm'
    : 'sessions.registrationWithSongRemoveConfirm';
}
