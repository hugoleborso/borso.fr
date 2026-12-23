// @FollowsBlueprint atom-lookup-variants
export const SEGMENT_TRACK_CLASS = 'bg-track shadow-track rounded-full flex shrink-0 gap-1 p-[3px]';

const SEGMENT_CLASS =
  'pressable focus-ring rounded-full flex h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 px-1.5 text-sm font-semibold';

export const SEGMENT_CLASS_BY_STATE: Readonly<Record<'picked' | 'idle', string>> = {
  picked: `${SEGMENT_CLASS} brass-fill`,
  idle: `${SEGMENT_CLASS} text-ink-chip`,
};
