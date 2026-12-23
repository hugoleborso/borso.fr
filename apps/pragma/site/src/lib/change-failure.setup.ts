import { outbox } from './api.client';
import { createNoticedFailures } from './change-failure.utils';

// @FollowsBlueprint machine-singleton
export const noticedFailures = createNoticedFailures(() =>
  outbox.read().refused.map((change) => change.key),
);

export const { selectChangeFailure } = noticedFailures;
