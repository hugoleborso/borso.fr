import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { randomInt } from 'node:crypto';
import { replacePassword } from '../accounts/accounts.service';
import { assertCompetitionIsOpen } from '../helpers/competition/competition-gate.core';
import { assertPasswordOfMemberCanBeReplaced } from './members.service';
import { buildTemporaryPassword } from './temporary-password.utils';

// @FollowsBlueprint service-orchestration
export async function givePassword(memberId: string, now: Date): Promise<string> {
  addWideEventFields({ 'team.changed_member_id': memberId });
  assertCompetitionIsOpen(now);
  await assertPasswordOfMemberCanBeReplaced(memberId);
  const password = buildTemporaryPassword((exclusiveMaximum) => randomInt(exclusiveMaximum));
  await replacePassword(memberId, password, now);
  return password;
}
