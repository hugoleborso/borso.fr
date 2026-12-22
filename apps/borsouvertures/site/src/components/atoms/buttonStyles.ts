const PRESS_CLASS =
  'transition-[background-color,color,transform] duration-(--motion-press) ease-press ' +
  'active:scale-(--press-scale) active:translate-y-(--press-shift) ' +
  'disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 disabled:active:translate-y-0 ';

const FACE_BASE =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-control ' +
  'border-(length:--border-button) text-base font-bold leading-tight text-center ';

const DEFAULT_COLOUR_CLASS = 'border-button-edge bg-button text-on-button hover:bg-surface';
const PRIMARY_COLOUR_CLASS = 'border-primary bg-primary text-on-primary hover:opacity-90';

export const BUTTON_CLASS =
  FACE_BASE +
  PRESS_CLASS +
  'min-h-12 shadow-button active:shadow-button-pressed ' +
  DEFAULT_COLOUR_CLASS;

export const ACTIVE_BUTTON_CLASS =
  FACE_BASE +
  PRESS_CLASS +
  'min-h-12 shadow-button active:shadow-button-pressed ' +
  PRIMARY_COLOUR_CLASS;

export const QUIET_BUTTON_CLASS =
  FACE_BASE +
  PRESS_CLASS +
  'min-h-12 px-2 border-transparent bg-transparent text-ink whitespace-nowrap ' +
  'underline underline-offset-4 decoration-2 hover:decoration-accent';

const EDGE_BASE =
  'group inline-grid min-h-12 rounded-control shadow-button active:shadow-button-pressed ' +
  PRESS_CLASS;

const RAISED_FACE_BASE =
  FACE_BASE +
  '-translate-y-(--edge) group-active:translate-y-0 group-disabled:translate-y-0 ' +
  'transition-transform duration-(--motion-press) ease-press ';

export const EDGE_CLASS = EDGE_BASE + 'bg-surface-edge';
export const ACTIVE_EDGE_CLASS = EDGE_BASE + 'bg-primary-edge';
export const FACE_CLASS = RAISED_FACE_BASE + DEFAULT_COLOUR_CLASS;
export const ACTIVE_FACE_CLASS = RAISED_FACE_BASE + PRIMARY_COLOUR_CLASS;
