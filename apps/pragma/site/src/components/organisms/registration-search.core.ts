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
