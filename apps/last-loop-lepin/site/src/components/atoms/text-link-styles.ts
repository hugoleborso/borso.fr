export type TextLinkLook = 'default' | 'header';

const TEXT_LINK_CLASS =
  'flex min-h-11 items-center font-mono text-ink underline underline-offset-4';

// @FollowsBlueprint atom-plain
export const TEXT_LINK_CLASS_BY_LOOK: Readonly<Record<TextLinkLook, string>> = {
  default: `${TEXT_LINK_CLASS} text-[12px] uppercase`,
  header: `${TEXT_LINK_CLASS} text-[11px]`,
};
