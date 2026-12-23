import { INPUT_BOUNDS } from '@domain/input-bounds.core';

export function normalizePseudo(typedPseudo: string): string {
  return typedPseudo.normalize('NFKC').replace(/\s+/gu, ' ').trim();
}

export function buildPseudoKey(typedPseudo: string): string {
  return normalizePseudo(typedPseudo).toLowerCase();
}

// @FollowsBlueprint core-decision
export function isPseudoAllowed(pseudo: string): boolean {
  const { minimum, maximum } = INPUT_BOUNDS.pseudoLength;
  if (pseudo.length < minimum || pseudo.length > maximum) return false;
  const hasOnlyAllowedCharacters = /^[\p{Script=Latin}\d ._-]+$/u.test(pseudo);
  const hasLetterOrDigit = /[\p{Script=Latin}\d]/u.test(pseudo);
  return hasOnlyAllowedCharacters && hasLetterOrDigit;
}
