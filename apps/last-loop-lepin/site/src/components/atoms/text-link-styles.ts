export type TextLinkLook = 'default' | 'header';

const SHARED_LOOK_CLASS =
  'flex min-h-11 items-center font-mono text-ink underline underline-offset-4';

// @FollowsBlueprint atom-plain
export const TEXT_LINK_CLASS_BY_LOOK: Readonly<Record<TextLinkLook, string>> = {
  default: `${SHARED_LOOK_CLASS} text-[12px] uppercase`,
  header: `${SHARED_LOOK_CLASS} text-[11px]`,
};
