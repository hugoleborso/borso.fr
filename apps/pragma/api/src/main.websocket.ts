import { buildSocketAnswer } from '@borso/shared/realtime/socket-answer';
import { runInWideEvent } from './helpers/observability/wide-event.setup';
import { buildSocketReply } from './realtime/realtime.service';

// @FollowsBlueprint api-lambda-entrypoint
export const handler = buildSocketAnswer(runInWideEvent, buildSocketReply);
