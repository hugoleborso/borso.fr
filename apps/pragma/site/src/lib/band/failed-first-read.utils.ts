import type { SyncConfig } from '@tanstack/react-db';

// @FollowsBlueprint utils-pure-module
export function stayOpenThroughFailedFirstRead<Row extends object>(
  sync: SyncConfig<Row, string>,
): SyncConfig<Row, string> {
  return { ...sync, sync: (run) => sync.sync({ ...run, fail: () => run.markReady() }) };
}
