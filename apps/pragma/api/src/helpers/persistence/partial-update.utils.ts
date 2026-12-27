import { listWrittenFields } from './seen-change.core';

// @FollowsBlueprint schema-refine-pure-helper
export function hasAnyField(update: object): boolean {
  return listWrittenFields(update).length > 0;
}
