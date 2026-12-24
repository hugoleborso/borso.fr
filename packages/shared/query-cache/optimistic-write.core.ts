type Updater<Data> = (now: Data | undefined) => Data | undefined;
export type Update<Data> = Data | undefined | Updater<Data>;

function isUpdater<Data>(update: Update<Data>): update is Updater<Data> {
  return typeof update === 'function';
}

// @FollowsBlueprint utils-pure-module
export function applyUpdate<Data>(update: Update<Data>, now: Data | undefined): Data | undefined {
  return isUpdater(update) ? update(now) : update;
}
