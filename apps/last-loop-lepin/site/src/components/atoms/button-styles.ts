export type ButtonVariant = 'default' | 'primary' | 'danger';
export type ButtonSize = 'default' | 'small';
export type ButtonJustify = 'center' | 'between';

export const BUTTON_BASE_CLASS =
  'inline-flex items-center gap-2 min-h-11 border-2 font-mono font-semibold uppercase tracking-[1px] disabled:cursor-not-allowed disabled:opacity-50';

export const BUTTON_CLASS_BY_VARIANT: Readonly<Record<ButtonVariant, string>> = {
  default: 'border-ink bg-card text-ink',
  primary: 'border-ink bg-accent text-accent-ink',
  danger: 'border-danger bg-transparent text-danger',
};

export const BUTTON_CLASS_BY_SIZE: Readonly<Record<ButtonSize, string>> = {
  default: 'px-4 py-2.5 text-[13px]',
  small: 'px-2.5 py-1.5 text-[12px]',
};

export const BUTTON_CLASS_BY_JUSTIFY: Readonly<Record<ButtonJustify, string>> = {
  center: 'justify-center',
  between: 'justify-between',
};
