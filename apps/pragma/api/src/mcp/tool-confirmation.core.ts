import { listWrittenFields } from '@borso/shared/persistence/database/seen-change';

export interface UpdateConfirmation {
  readonly id: string;
  readonly updated: readonly string[];
}

// @FollowsBlueprint core-projection
export function confirmUpdate(id: string, changes: object): UpdateConfirmation {
  return { id, updated: listWrittenFields(changes) };
}
