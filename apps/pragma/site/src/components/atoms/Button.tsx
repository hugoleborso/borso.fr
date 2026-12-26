import { type ButtonHTMLAttributes, forwardRef } from 'react';
import { useIsOnline } from '../../lib/online-status.hook';
import {
  type ButtonVariantProps,
  buttonVariants,
  DEFAULT_BUTTON_VARIANT,
  PHONE_HIDDEN_LABEL_CLASS,
} from './button.variants';
import { composeClassName } from './class-name.utils';
import { Icon, type IconName } from './Icon';
import { OfflineGlyph } from './OfflineGlyph';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonVariantProps {
  readonly icon: IconName;
  readonly iconPosition?: 'start' | 'end';
  readonly needsNetwork?: boolean;
}

const ICON_SIZE_BY_BUTTON_SIZE = { sm: 'sm', md: 'md', lg: 'lg' } as const;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      labelDisplay,
      icon,
      iconPosition = 'start',
      needsNetwork = false,
      disabled = false,
      type = 'button',
      children,
      ...rest
    },
    ref,
  ) => {
    const isLabelHiddenOnPhone = labelDisplay === 'wide-only';
    const isOnline = useIsOnline();
    const isCutOff = needsNetwork && !isOnline;
    const iconSize = ICON_SIZE_BY_BUTTON_SIZE[size ?? 'md'];
    const glyph = isCutOff ? (
      <OfflineGlyph size={iconSize} />
    ) : (
      <Icon name={icon} size={iconSize} />
    );
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isCutOff}
        data-variant={variant ?? DEFAULT_BUTTON_VARIANT}
        className={composeClassName(buttonVariants({ variant, size, labelDisplay }), className)}
        {...rest}
      >
        {iconPosition === 'start' ? glyph : null}
        {isLabelHiddenOnPhone ? (
          <span className={PHONE_HIDDEN_LABEL_CLASS}>{children}</span>
        ) : (
          children
        )}
        {iconPosition === 'end' ? glyph : null}
      </button>
    );
  },
);
Button.displayName = 'Button';
