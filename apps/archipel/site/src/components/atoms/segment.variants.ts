// @FollowsBlueprint atom-lookup-variants
export const SEGMENT_TRACK_CLASS = 'on-panel bg-pale rounded-full flex shrink-0 gap-1 p-[3px]';

const SEGMENT_CLASS =
  'pressable focus-ring rounded-full flex h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 px-1.5 text-[min(0.875rem,3.75vw)]/5 font-semibold narrow:gap-1 narrow:px-0.5';

export const SEGMENT_CLASS_BY_STATE: Readonly<Record<'picked' | 'idle', string>> = {
  picked: `${SEGMENT_CLASS} bg-ink text-on-dark`,
  idle: `${SEGMENT_CLASS} text-ink`,
};
