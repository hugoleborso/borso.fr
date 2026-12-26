/** @DependsOnExternal browser-broadcast-channel */

const CHANNEL_NAME = 'pragma-band-changes';

export interface TabNews {
  readonly tell: () => void;
  readonly close: () => void;
}

const NO_OTHER_TAB: TabNews = { tell: () => undefined, close: () => undefined };

// @FollowsBlueprint injected-browser-api
export function openTabNews(onTold: () => void): TabNews {
  if (!('BroadcastChannel' in globalThis)) return NO_OTHER_TAB;
  const channel = new BroadcastChannel(CHANNEL_NAME);
  let isClosed = false;
  channel.addEventListener('message', onTold);
  return {
    tell: () => {
      if (!isClosed) channel.postMessage(null);
    },
    close: () => {
      isClosed = true;
      channel.removeEventListener('message', onTold);
      channel.close();
    },
  };
}
