import type { ReactNode } from 'react';
import { isPressHeld } from './table-button.core';
import {
  TABLE_BUTTON_BASE_CLASS,
  TABLE_BUTTON_CLASS_BY_SIZE,
  TABLE_BUTTON_CLASS_BY_TONE,
  type TableButtonSize,
  type TableButtonTone,
} from './table-button.variants';

interface TableButtonProps {
  readonly children: ReactNode;
  readonly onPress?: () => void;
  readonly tone?: TableButtonTone;
  readonly size?: TableButtonSize;
  readonly label?: string;
  readonly isDisabled?: boolean;
  readonly isBusy?: boolean;
  readonly isPressed?: boolean;
  readonly isExpanded?: boolean;
  readonly className?: string;
  readonly testId?: string;
  readonly type?: 'button' | 'submit';
}

// @FollowsBlueprint atom-lookup-variants
export function TableButton({
  children,
  onPress,
  tone = 'plain',
  size = 'tile',
  label,
  isDisabled = false,
  isBusy = false,
  isPressed,
  isExpanded,
  className = '',
  testId,
  type = 'button',
}: TableButtonProps) {
  return (
    <button
      type={type}
      className={[
        TABLE_BUTTON_BASE_CLASS,
        TABLE_BUTTON_CLASS_BY_TONE[tone],
        TABLE_BUTTON_CLASS_BY_SIZE[size],
        className,
      ].join(' ')}
      onClick={onPress}
      disabled={isPressHeld(isDisabled, isBusy)}
      aria-busy={isBusy ? true : undefined}
      aria-label={label}
      aria-pressed={isPressed}
      aria-expanded={isExpanded}
      title={label}
      data-testid={testId}
    >
      {children}
    </button>
  );
}
