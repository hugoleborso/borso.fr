// @FollowsBlueprint atom-lookup-variants
import { RAISED_BUTTON_CLASS_BY_TONE } from './raised-button.variants';

export type TableButtonTone = 'primary' | 'go' | 'plain' | 'stop' | 'chosen' | 'flat';
export type TableButtonSize = 'wide' | 'bar' | 'tile' | 'square' | 'round';

export const TABLE_BUTTON_BASE_CLASS =
  'pressable inline-flex items-center justify-center gap-2 font-display select-none';

const FADED_WHEN_DISABLED = 'disabled:opacity-45 disabled:shadow-none';

export const TABLE_BUTTON_CLASS_BY_TONE: Readonly<Record<TableButtonTone, string>> = {
  primary: RAISED_BUTTON_CLASS_BY_TONE.go,
  go: `bg-yes text-on-dark shadow-button-go border border-yes-edge ${FADED_WHEN_DISABLED}`,
  plain: `bg-parchment text-ink shadow-button border border-parchment-edge/60 ${FADED_WHEN_DISABLED}`,
  stop: `bg-no text-on-dark shadow-button-stop border border-no-edge ${FADED_WHEN_DISABLED}`,
  chosen: `bg-parchment-light text-ink shadow-button border-2 border-gold ${FADED_WHEN_DISABLED}`,
  flat: `bg-paper-row/70 text-ink border border-parchment-edge/30 ${FADED_WHEN_DISABLED}`,
};

export const TABLE_BUTTON_CLASS_BY_SIZE: Readonly<Record<TableButtonSize, string>> = {
  wide: 'min-h-14 w-full rounded-panel px-4 text-lg',
  bar: 'min-h-13 w-full rounded-panel px-4 text-lg',
  tile: 'min-h-11 rounded-panel px-3 text-base',
  square: 'h-11 w-11 shrink-0 rounded-panel',
  round: 'h-12 w-12 shrink-0 rounded-full',
};
