import { DISPLAY_CLASS } from './display-styles';

const FACE_BASE =
  'inline-flex items-center justify-center gap-2 px-4 rounded-control text-center ' +
  'border-(length:--border-button) border-outline shadow-button ' +
  DISPLAY_CLASS +
  ' ';

const DISABLED_CLASS = 'disabled:cursor-not-allowed disabled:opacity-60 ';

const DEFAULT_COLOUR_CLASS = 'bg-button text-on-button';
const PRIMARY_COLOUR_CLASS = 'bg-primary bg-(image:--image-primary) text-on-primary';

const SINGLE_BASE =
  FACE_BASE +
  DISABLED_CLASS +
  'min-h-12 text-lg leading-tight transition-transform duration-(--motion-press) ease-press ' +
  'active:[transform:var(--transform-tap)] ';

export const BUTTON_CLASS = SINGLE_BASE + DEFAULT_COLOUR_CLASS;
export const ACTIVE_BUTTON_CLASS = SINGLE_BASE + PRIMARY_COLOUR_CLASS;

export const QUIET_BUTTON_CLASS =
  'inline-flex items-center justify-center min-h-12 px-2 text-base font-bold text-ink whitespace-nowrap ' +
  'underline underline-offset-4 decoration-2 hover:decoration-accent ' +
  DISABLED_CLASS;

export const EDGE_CLASS = 'group inline-grid rounded-control touch-manipulation ' + DISABLED_CLASS;

export const FACE_CLASS =
  FACE_BASE +
  '[transform:var(--transform-rest)] group-active:[transform:var(--transform-press)] ' +
  'transition-transform duration-(--motion-press) ease-press ';

export const DEFAULT_EDGE_COLOUR_CLASS = 'bg-button-edge ';
export const PRIMARY_EDGE_COLOUR_CLASS = 'bg-primary-edge ';
export const DEFAULT_FACE_COLOUR_CLASS = DEFAULT_COLOUR_CLASS + ' ';
export const PRIMARY_FACE_COLOUR_CLASS = PRIMARY_COLOUR_CLASS + ' ';
