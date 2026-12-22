import { createHash } from 'node:crypto';

// @FollowsBlueprint utils-pure-module
export function hashTokenHex(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
