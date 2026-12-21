import { MAXIMUM_GROUP_NAME_LENGTH } from '@domain/group.types';

export type GroupTab = 'leaderboard' | 'games';

// @FollowsBlueprint core-form-schema
export function readGroupName(form: FormData): string {
  const name = form.get('name');
  return typeof name === 'string' ? name.trim().slice(0, MAXIMUM_GROUP_NAME_LENGTH) : '';
}
