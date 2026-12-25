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
  | 'tile-large'
  | 'row'
  | 'inline'
  | 'line'
  | 'quick'
  | 'text'
  | 'speed'
  | 'play'
  | 'wide'
  | 'tile'
  | 'square'
  | 'round';

export const TABLE_BUTTON_BASE_CLASS = 'inline-flex items-center justify-center gap-2 select-none';

export const TABLE_BUTTON_CLASS_BY_TONE: Readonly<Record<TableButtonTone, string>> = {
  primary: RAISED_BUTTON_CLASS_BY_TONE.go,
  paper: RAISED_BUTTON_CLASS_BY_TONE.paper,
  choice: RAISED_BUTTON_CLASS_BY_TONE.paper,
  picked: RAISED_BUTTON_CLASS_BY_TONE.chosen,
  link: 'pressable focus-ring rounded-full text-link text-sm font-semibold disabled:text-ink-soft',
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
  'tile-large': 'h-28 min-w-0 flex-1 flex-col gap-3 rounded-field',
  row: 'h-16 w-full rounded-full gap-3 px-5',
  inline: 'h-11 shrink-0 rounded-full px-4',
  line: 'h-11 w-full px-3',
  text: 'h-11 min-w-0 shrink-0',
  speed: 'h-12 w-23 shrink-0 rounded-full',
  play: 'size-15 shrink-0 rounded-full',
  wide: 'min-h-14 w-full rounded-full px-4 text-lg',
  tile: 'size-14 shrink-0 rounded-full',
  square: 'h-11 w-11 shrink-0 rounded-full',
  round: 'h-12 w-12 shrink-0 rounded-full lg:size-14 lg:[&>svg]:size-7',
};
