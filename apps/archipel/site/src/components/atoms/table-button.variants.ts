// @FollowsBlueprint atom-lookup-variants
import { RAISED_BUTTON_CLASS_BY_TONE } from './raised-button.variants';

export type TableButtonTone =
  | 'primary'
  | 'paper'
  | 'choice'
  | 'picked'
  | 'link'
  | 'bare'
  | 'danger'
  | 'go'
  | 'plain'
  | 'stop'
  | 'chosen';
export type TableButtonSize =
  | 'action'
  | 'bar'
  | 'block'
  | 'side'
  | 'row'
  | 'inline'
  | 'line'
  | 'quick'
  | 'text'
  | 'speed'
  | 'play'
  | 'wide'
  | 'band'
  | 'band-round'
  | 'tile'
  | 'square'
  | 'round'
  | 'strip';

export const TABLE_BUTTON_BASE_CLASS = 'inline-flex items-center justify-center gap-2 select-none';

export const TABLE_BUTTON_CLASS_BY_TONE: Readonly<Record<TableButtonTone, string>> = {
  primary: RAISED_BUTTON_CLASS_BY_TONE.go,
  paper: RAISED_BUTTON_CLASS_BY_TONE.paper,
  choice: RAISED_BUTTON_CLASS_BY_TONE.paper,
  picked: RAISED_BUTTON_CLASS_BY_TONE.chosen,
  link: 'pressable focus-ring rounded-full text-link font-display text-sm disabled:text-ink-soft',
  bare: 'pressable focus-ring text-ink',
  danger: RAISED_BUTTON_CLASS_BY_TONE.stop,
  go: RAISED_BUTTON_CLASS_BY_TONE.go,
  plain: RAISED_BUTTON_CLASS_BY_TONE.paper,
  stop: RAISED_BUTTON_CLASS_BY_TONE.stop,
  chosen: RAISED_BUTTON_CLASS_BY_TONE.chosen,
};

export const TABLE_BUTTON_CLASS_BY_SIZE: Readonly<Record<TableButtonSize, string>> = {
  action: 'h-14 w-full rounded-full px-4',
  bar: 'h-13 w-full min-w-0 rounded-full px-4',
  quick:
    'relative mx-auto h-10 w-full max-w-100 rounded-full px-4 before:absolute before:inset-x-0 before:-inset-y-[4.5px]',
  block: 'size-13 shrink-0 rounded-full',
  side: 'h-13 w-30 shrink-0 rounded-full px-3',
  row: 'h-16 w-full rounded-full gap-3 px-5',
  inline: 'h-11 shrink-0 rounded-full px-4',
  line: 'h-11 w-full px-3',
  text: 'h-11 min-w-0 shrink-0',
  speed: 'h-12 w-23 shrink-0 rounded-full',
  play: 'size-15 shrink-0 rounded-full',
  wide: 'min-h-14 w-full rounded-full px-4 text-lg',
  band: 'h-11.5 rounded-full px-4 text-base whitespace-nowrap lg:h-14.5 lg:text-lg',
  'band-round': 'size-11.5 shrink-0 rounded-full lg:size-14.5',
  tile: 'size-14 shrink-0 rounded-full',
  square: 'h-11 w-11 shrink-0 rounded-full',
  round: 'h-12 w-12 shrink-0 rounded-full lg:size-14 lg:[&>svg]:size-7',
  strip:
    'relative size-9.5 shrink-0 rounded-full before:absolute before:-inset-[3px] lg:size-12 lg:before:inset-0 lg:[&>svg]:size-6.5',
};
