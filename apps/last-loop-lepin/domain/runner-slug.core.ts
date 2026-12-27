import { MAXIMUM_RUNNER_SLUG_LENGTH, MINIMUM_RUNNER_SLUG_LENGTH } from './runner-limits.core';

const DIACRITIC_PATTERN = /[\u0300-\u036F]/g;
const NON_SLUG_PATTERN = /[^a-z0-9]+/g;
const OUTER_DASHES_PATTERN = /^-+|-+$/g;
const FALLBACK_RUNNER_SLUG = 'runner';

function slugifyDisplayName(displayName: string): string {
  const slug = displayName
    .toLowerCase()
    .normalize('NFD')
    .replace(DIACRITIC_PATTERN, '')
    .replace(NON_SLUG_PATTERN, '-')
    .replace(OUTER_DASHES_PATTERN, '');
  return slug.length < MINIMUM_RUNNER_SLUG_LENGTH ? FALLBACK_RUNNER_SLUG : slug;
}

// @FollowsBlueprint core-decision
export function buildRunnerSlug(displayName: string, rankAmongNamesakes: number): string {
  const counter = rankAmongNamesakes === 1 ? '' : `-${rankAmongNamesakes}`;
  const base = slugifyDisplayName(displayName)
    .slice(0, MAXIMUM_RUNNER_SLUG_LENGTH - counter.length)
    .replace(OUTER_DASHES_PATTERN, '');
  return `${base}${counter}`;
}
