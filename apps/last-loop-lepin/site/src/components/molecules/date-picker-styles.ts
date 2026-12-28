export type DateFieldDensity = 'normal' | 'compact';

export const DATE_FIELD_FRAME_CLASS =
  'flex w-full min-h-11 items-center border-0 border-b-2 border-ink bg-card font-mono text-[13px] text-ink data-focus-within:outline-2 data-focus-within:outline-offset-2 data-focus-within:outline-accent data-invalid:border-danger';

const DATE_INPUT_CLASS = 'flex min-w-0 flex-1 items-center py-2.5 tabular-nums';

export const DATE_INPUT_CLASS_BY_DENSITY: Readonly<Record<DateFieldDensity, string>> = {
  normal: `${DATE_INPUT_CLASS} px-3`,
  compact: `${DATE_INPUT_CLASS} pl-1 text-[11px] tracking-tighter sm:px-3 sm:text-[13px] sm:tracking-normal`,
};

export const TIME_INPUT_CLASS = `${DATE_FIELD_FRAME_CLASS} px-3 py-2.5 tabular-nums`;

export const DATE_SEGMENT_CLASS =
  'whitespace-pre rounded-none px-px caret-transparent outline-none data-placeholder:text-ink-3 data-[type=literal]:px-0 data-focused:bg-accent data-focused:text-accent-ink';

export const CALENDAR_TRIGGER_CLASS =
  '-mb-0.5 -ml-1 flex size-11 shrink-0 cursor-pointer items-center justify-center text-ink-3 outline-none data-hovered:text-ink data-pressed:text-accent data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:-outline-offset-2 data-focus-visible:outline-accent';

const CALENDAR_POPOVER_CLASS =
  'z-50 max-w-[calc(100vw-24px)] max-h-none! border-2 border-ink bg-paper p-3 text-ink outline-none';

export const CALENDAR_POPOVER_CLASS_BY_DENSITY: Readonly<Record<DateFieldDensity, string>> = {
  normal: `${CALENDAR_POPOVER_CLASS} foot:fixed! foot:top-auto! foot:bottom-2!`,
  compact: `${CALENDAR_POPOVER_CLASS} low:fixed! low:top-auto! low:bottom-2!`,
};

export const CALENDAR_NAVIGATION_CLASS =
  'flex size-11 cursor-pointer items-center justify-center text-ink outline-none data-hovered:bg-bg-elev-2 data-disabled:text-ink-mute data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:-outline-offset-2 data-focus-visible:outline-accent';

export const CALENDAR_HEADING_CLASS =
  'm-0 flex-1 text-center font-display type-20 font-black uppercase leading-capitals tracking-[0.02em]';

export const CALENDAR_WEEKDAY_CLASS =
  'pb-1 text-center text-[11px] font-medium uppercase tracking-[0.08em] max-[374px]:tracking-normal text-ink-3';

export const CALENDAR_DAY_CLASS =
  'flex size-11 max-[374px]:w-[38px] sideways:h-9 cursor-pointer items-center justify-center font-mono text-[13px] tabular-nums outline-none data-hovered:bg-bg-elev-2 data-selected:bg-accent data-selected:font-semibold data-selected:text-accent-ink data-outside-month:invisible data-disabled:cursor-default data-disabled:text-ink-mute data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:-outline-offset-2 data-focus-visible:outline-ink';
