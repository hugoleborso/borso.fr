import { replaceEqualDeep } from '@tanstack/react-query';

// @FollowsBlueprint core-decision
export function isSameData<TValue>(before: TValue, after: TValue): boolean {
  return replaceEqualDeep(before, after) === before;
}
