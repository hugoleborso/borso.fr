import { isSame, type Undo } from './undo-own-change.core';

type Updater<Data> = (now: Data | undefined) => Data | undefined;
export type Update<Data> = Data | undefined | Updater<Data>;

export interface OptimisticWrite {
  before: unknown;
  written: unknown;
  readonly undo: Undo;
  replay(before: unknown): unknown;
  next: OptimisticWrite | undefined;
}

function isUpdater<Data>(update: Update<Data>): update is Updater<Data> {
  return typeof update === 'function';
}

export function applyUpdate<Data>(update: Update<Data>, now: Data | undefined): Data | undefined {
  return isUpdater(update) ? update(now) : update;
}

function listLaterWrites({ next }: OptimisticWrite): readonly OptimisticWrite[] {
  return next === undefined ? [] : [next, ...listLaterWrites(next)];
}

// @FollowsBlueprint utils-pure-module
export function takeBackWrite(refused: OptimisticWrite, now: unknown): unknown {
  const undo = (state: unknown) => refused.undo(refused.before, refused.written, state);
  const later = listLaterWrites(refused);
  const isUntouchedSince = isSame(now, (later.at(-1) ?? refused).written);
  const undone = isUntouchedSince ? null : undo(now);
  let state = refused.before;
  for (const write of later) {
    const written = isUntouchedSince ? write.replay(state) : undo(write.written);
    Object.assign(write, { before: isUntouchedSince ? state : undo(write.before), written });
    state = written;
  }
  Object.assign(refused, { written: refused.before, replay: (before: unknown) => before });
  return isUntouchedSince ? state : undone;
}
