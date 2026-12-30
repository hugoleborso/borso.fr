export type Asker = 'page' | 'sheet';

export interface AskingScreen {
  readonly asker: Asker;
  readonly pathname: string;
  readonly sheet: Pick<Element, 'isConnected'> | null;
}

export interface CurrentScreen {
  readonly pathname: string;
  readonly topSheet: Pick<Element, 'isConnected'> | null;
  readonly isTypedIn: boolean;
}

// @FollowsBlueprint core-decision
export function isAskingScreenShown(asking: AskingScreen, now: CurrentScreen): boolean {
  if (now.pathname !== asking.pathname || now.isTypedIn) return false;
  if (asking.asker === 'page' || asking.sheet === null) {
    return now.topSheet === null || now.topSheet === asking.sheet;
  }
  return asking.sheet.isConnected;
}
