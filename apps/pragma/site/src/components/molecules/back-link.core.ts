const PRIMARY_BUTTON = 0;

export type BackLinkMove = 'step-back' | 'follow-link';

export interface BackLinkClick {
  readonly button: number;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
}

function isPlainPrimaryClick(click: BackLinkClick): boolean {
  return (
    click.button === PRIMARY_BUTTON &&
    !click.metaKey &&
    !click.altKey &&
    !click.ctrlKey &&
    !click.shiftKey
  );
}

export function isParentEntry(previousEntryUrl: string | null, parentPath: string): boolean {
  if (previousEntryUrl === null) return false;
  const parentPathname = new URL(parentPath, previousEntryUrl).pathname;
  return new URL(previousEntryUrl).pathname === parentPathname;
}

// @FollowsBlueprint core-decision
export function selectBackLinkMove(
  click: BackLinkClick,
  previousEntryUrl: string | null,
  parentPath: string,
): BackLinkMove {
  const isSteppingBack = isPlainPrimaryClick(click) && isParentEntry(previousEntryUrl, parentPath);
  return isSteppingBack ? 'step-back' : 'follow-link';
}
