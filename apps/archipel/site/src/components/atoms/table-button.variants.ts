// @FollowsBlueprint atom-lookup-variants
import { RAISED_BUTTON_CLASS_BY_TONE } from './raised-button.variants';

export type TableButtonTone =
  | 'primary'
  | 'paper'
  | 'choice'
  | 'picked'
  | 'chip'
  | 'link'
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
  | 'text'
  | 'speed'
  | 'play'
  | 'wide'
  | 'tile'
  | 'square'
  | 'round';

export const TABLE_BUTTON_BASE_CLASS =
  'pressable inline-flex items-center justify-center gap-2 font-display select-none';

const FADED_WHEN_DISABLED = 'disabled:opacity-45 disabled:shadow-none';

const CHOICE_CLASS =
  'text-ink border-parchment-edge border-[1.5px] disabled:text-ink-soft disabled:border-parchment-edge/45';

export const TABLE_BUTTON_CLASS_BY_TONE: Readonly<Record<TableButtonTone, string>> = {
  primary: RAISED_BUTTON_CLASS_BY_TONE.go,
  paper: RAISED_BUTTON_CLASS_BY_TONE.paper,
  choice: `bg-field ${CHOICE_CLASS}`,
  picked: 'bg-parchment text-ink border-gold border-2',
  chip: 'bg-chip text-ink border-parchment-edge border disabled:text-ink-soft',
  link: 'text-link text-sm disabled:text-ink-soft',
  danger: RAISED_BUTTON_CLASS_BY_TONE.stop,
  go: `bg-yes text-on-dark shadow-button-go border border-yes-edge ${FADED_WHEN_DISABLED}`,
  plain: `bg-parchment text-ink shadow-button border border-parchment-edge/60 ${FADED_WHEN_DISABLED}`,
  stop: `bg-no text-on-dark shadow-button-stop border border-no-edge ${FADED_WHEN_DISABLED}`,
  chosen: `bg-parchment-light text-ink shadow-button border-2 border-gold ${FADED_WHEN_DISABLED}`,
};

export const TABLE_BUTTON_CLASS_BY_SIZE: Readonly<Record<TableButtonSize, string>> = {
  action: 'h-14 w-full rounded-panel px-3.5',
  bar: 'h-13 w-full min-w-0 rounded-panel px-3',
  block: 'h-13 w-14 shrink-0 rounded-panel',
  side: 'h-13 w-30 shrink-0 rounded-panel px-3',
  'tile-large': 'h-28 min-w-0 flex-1 flex-col gap-3 rounded-panel',
  row: 'h-16 w-full rounded-panel gap-3 px-3',
  inline: 'h-11 shrink-0 rounded-panel px-3',
  line: 'h-11 w-full rounded-panel px-3',
  text: 'h-11 min-w-0 shrink-0',
  speed: 'h-12 w-23 shrink-0 rounded-panel',
  play: 'size-15 shrink-0 rounded-full',
  wide: 'min-h-14 w-full rounded-panel px-4 text-lg',
  tile: 'min-h-11 rounded-panel px-3 text-base',
  square: 'h-11 w-11 shrink-0 rounded-panel',
  round: 'h-12 w-12 shrink-0 rounded-full',
};
