import {
  DEFAULT_EDGE_COLOUR_CLASS,
  DEFAULT_FACE_COLOUR_CLASS,
  EDGE_CLASS,
  FACE_CLASS,
  PRIMARY_EDGE_COLOUR_CLASS,
  PRIMARY_FACE_COLOUR_CLASS,
  QUIET_BUTTON_CLASS,
} from './buttonStyles';

export type ButtonVariant = 'default' | 'primary' | 'quiet';
export type ButtonSize = 'regular' | 'large';

interface ButtonLook {
  edge: string;
  face: string;
}

const DEFAULT_EDGE = EDGE_CLASS + DEFAULT_EDGE_COLOUR_CLASS;
const DEFAULT_FACE = FACE_CLASS + DEFAULT_FACE_COLOUR_CLASS;
const PRIMARY_EDGE = EDGE_CLASS + PRIMARY_EDGE_COLOUR_CLASS;
const PRIMARY_FACE = FACE_CLASS + PRIMARY_FACE_COLOUR_CLASS;

const LOOK_BY_VARIANT: Record<ButtonVariant, Record<ButtonSize, ButtonLook>> = {
  default: {
    regular: { edge: DEFAULT_EDGE + 'min-h-13', face: DEFAULT_FACE + 'text-lg leading-tight' },
    large: { edge: DEFAULT_EDGE + 'min-h-15', face: DEFAULT_FACE + 'text-xl leading-tight' },
  },
  primary: {
    regular: { edge: PRIMARY_EDGE + 'min-h-13', face: PRIMARY_FACE + 'text-lg leading-tight' },
    large: { edge: PRIMARY_EDGE + 'min-h-15', face: PRIMARY_FACE + 'text-action' },
  },
  quiet: {
    regular: { edge: QUIET_BUTTON_CLASS, face: 'contents' },
    large: { edge: QUIET_BUTTON_CLASS, face: 'contents' },
  },
};

interface ButtonProps {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  isDisabled?: boolean;
  type?: 'button' | 'submit';
  onActivate?: () => void;
}

// @FollowsBlueprint atom-lookup-variants
export function Button({
  label,
  variant = 'default',
  size = 'regular',
  isDisabled = false,
  type = 'button',
  onActivate,
}: ButtonProps) {
  const look = LOOK_BY_VARIANT[variant][size];
  return (
    <button type={type} className={look.edge} disabled={isDisabled} onClick={onActivate}>
      <span className={look.face}>{label}</span>
    </button>
  );
}
