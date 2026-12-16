/** @Feature concert-registrations */

export interface SearchableRegistration {
  readonly firstName: string;
  readonly email: string;
}

const COMBINING_MARKS = /\p{Diacritic}/gu;

function foldForSearch(text: string): string {
  return text.normalize('NFD').replaceAll(COMBINING_MARKS, '').trim().toLowerCase();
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
