// @FollowsBlueprint atom-lookup-variants
export const SEGMENT_TRACK_CLASS = 'bg-field rounded-panel flex shrink-0 gap-1 p-[3px]';

export const SEGMENT_CLASS_BY_STATE: Readonly<Record<'picked' | 'idle', string>> = {
  picked:
    'pressable rounded-panel font-display bg-parchment border-gold text-ink flex h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 border-2 px-1.5 text-sm',
  idle: 'pressable rounded-panel font-display text-ink-soft flex h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 px-1.5 text-sm',
};
