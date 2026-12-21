// @FollowsBlueprint atom-lookup-variants
export type TableButtonTone = 'go' | 'plain' | 'stop' | 'chosen' | 'flat';
export type TableButtonSize = 'wide' | 'tile' | 'square' | 'round';

export const TABLE_BUTTON_BASE_CLASS =
  'pressable inline-flex items-center justify-center gap-2 font-display select-none disabled:opacity-45 disabled:shadow-none';

export const TABLE_BUTTON_CLASS_BY_TONE: Readonly<Record<TableButtonTone, string>> = {
  go: 'bg-yes text-on-dark shadow-button-go border border-yes-edge',
  plain: 'bg-parchment text-ink shadow-button border border-parchment-edge/60',
  stop: 'bg-no text-on-dark shadow-button-stop border border-no-edge',
  chosen: 'bg-parchment-light text-ink shadow-button border-2 border-gold',
  flat: 'bg-paper-row/70 text-ink border border-parchment-edge/30',
};

export const TABLE_BUTTON_CLASS_BY_SIZE: Readonly<Record<TableButtonSize, string>> = {
  wide: 'min-h-14 w-full rounded-panel px-4 text-lg',
  tile: 'min-h-11 rounded-panel px-3 text-base',
  square: 'h-11 w-11 shrink-0 rounded-panel',
  round: 'h-12 w-12 shrink-0 rounded-full',
};
