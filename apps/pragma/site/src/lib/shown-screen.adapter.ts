/** @DependsOnExternal browser-document */

export type Asker = 'page' | 'sheet';

export interface ShownScreen {
  readonly asker: Asker;
  readonly pathname: string;
  readonly sheet: Element | null;
}

const SHEET_SELECTOR = '[data-sheet]';

function readTopSheet(): Element | null {
  return [...document.querySelectorAll(SHEET_SELECTOR)].at(-1) ?? null;
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function readShownScreen(asker: Asker): ShownScreen {
  return { asker, pathname: location.pathname, sheet: readTopSheet() };
}

export function isStillShown(screen: ShownScreen): boolean {
  if (location.pathname !== screen.pathname) return false;
  if (screen.asker === 'page' || screen.sheet === null) {
    return [null, screen.sheet].includes(readTopSheet());
  }
  return screen.sheet.isConnected;
}
