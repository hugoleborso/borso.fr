/** @Feature live-invalidation */

import { type MemberPresence, watchMemberPresence } from './member-presence.adapter';

const started: { presence?: MemberPresence } = {};

// @FollowsBlueprint machine-singleton
export function readMemberPresence(): MemberPresence {
  started.presence ??= watchMemberPresence();
  return started.presence;
}
