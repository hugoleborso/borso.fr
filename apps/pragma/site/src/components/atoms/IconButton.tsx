import { type ButtonHTMLAttributes, forwardRef, useId } from 'react';
import { useIsOnline } from '../../lib/online-status.hook';
import { type IconButtonVariantProps, iconButtonVariants } from './button.variants';
import { composeClassName } from './class-name.utils';
import { Icon, type IconName } from './Icon';
import { OfflineGlyph } from './OfflineGlyph';

export interface IconButtonProps
  extends
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'>,
    IconButtonVariantProps {
  readonly icon: IconName;
  readonly label: string;
  readonly needsNetwork?: boolean;
}

const ICON_SIZE_BY_BUTTON_SIZE = { sm: 'sm', md: 'md' } as const;

// @FollowsBlueprint atom-variant
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      className,
      variant,
      size,
      icon,
      label,
      needsNetwork = false,
      disabled = false,
      type = 'button',
      title,
      ...rest
    },
    ref,
  ) => {
    const glyphId = useId();
    const isOnline = useIsOnline();
    const isCutOff = needsNetwork && !isOnline;
    const iconSize = ICON_SIZE_BY_BUTTON_SIZE[size ?? 'md'];
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isCutOff}
        aria-label={label}
        aria-describedby={isCutOff ? glyphId : undefined}
        title={title ?? label}
        className={composeClassName(iconButtonVariants({ variant, size }), className)}
        {...rest}
      >
        {isCutOff ? (
          <OfflineGlyph id={glyphId} size={iconSize} />
        ) : (
          <Icon name={icon} size={iconSize} />
        )}
      </button>
    );
  },
);
IconButton.displayName = 'IconButton';
