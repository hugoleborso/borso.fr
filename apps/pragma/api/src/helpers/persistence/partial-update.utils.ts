import { listWrittenFields } from '@borso/shared/persistence/database/seen-change';

// @FollowsBlueprint schema-refine-pure-helper
export function hasAnyField(update: object): boolean {
  return listWrittenFields(update).length > 0;
}
