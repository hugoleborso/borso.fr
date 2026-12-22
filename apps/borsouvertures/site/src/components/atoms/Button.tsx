import {
  ACTIVE_EDGE_CLASS,
  ACTIVE_FACE_CLASS,
  EDGE_CLASS,
  FACE_CLASS,
  QUIET_BUTTON_CLASS,
} from './buttonStyles';

export type ButtonVariant = 'default' | 'primary' | 'quiet';

const CLASS_BY_VARIANT: Record<ButtonVariant, { edge: string; face: string }> = {
  default: { edge: EDGE_CLASS, face: FACE_CLASS },
  primary: { edge: ACTIVE_EDGE_CLASS, face: ACTIVE_FACE_CLASS },
  quiet: { edge: QUIET_BUTTON_CLASS, face: 'contents' },
};

interface ButtonProps {
  label: string;
  variant?: ButtonVariant;
  isDisabled?: boolean;
  onActivate: () => void;
}

// @FollowsBlueprint atom-lookup-variants
export function Button({
  label,
  variant = 'default',
  isDisabled = false,
  onActivate,
}: ButtonProps) {
  const look = CLASS_BY_VARIANT[variant];
  return (
    <button type="button" className={look.edge} disabled={isDisabled} onClick={onActivate}>
      <span className={look.face}>{label}</span>
    </button>
  );
}
