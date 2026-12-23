export type Asker = 'page' | 'sheet';

export interface ShownScreen {
  readonly asker: Asker;
  readonly pathname: string;
  readonly sheet: Element | null;
  readonly isTypedIn: () => boolean;
}

const SHEET_SELECTOR = '[data-sheet]';
const SHEET_BODY_SELECTOR = '[data-sheet-body]';

function readTopSheet(): Element | null {
  return [...document.querySelectorAll(SHEET_SELECTOR)].at(-1) ?? null;
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function readShownScreen(asker: Asker): ShownScreen {
  const sheet = readTopSheet();
  let isTypedIn = false;
  const noteTyping = (): void => {
    isTypedIn = true;
  };
  const isSheetAsking = asker === 'sheet';
  if (isSheetAsking) (sheet ?? document).addEventListener('input', noteTyping, { once: true });
  return { asker, pathname: location.pathname, sheet, isTypedIn: () => isTypedIn };
}

export function isStillShown(screen: ShownScreen): boolean {
  if (location.pathname !== screen.pathname || screen.isTypedIn()) return false;
  if (screen.asker === 'page' || screen.sheet === null) {
    return [null, screen.sheet].includes(readTopSheet());
  }
  return screen.sheet.isConnected;
}

export function lockForm(): () => void {
  const sheet = readTopSheet();
  const form =
    sheet === null ? document.querySelector('main') : sheet.querySelector(SHEET_BODY_SELECTOR);
  form?.toggleAttribute('inert', true);
  return () => form?.removeAttribute('inert');
}
