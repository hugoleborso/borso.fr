import type { JSX } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { type IconButtonVariantProps, iconButtonVariants } from './button.variants';
import { composeClassName } from './class-name.utils';
import { Icon, type IconName } from './Icon';

export interface IconButtonLinkProps
  extends Omit<LinkProps, 'children' | 'aria-label'>, IconButtonVariantProps {
  readonly icon: IconName;
  readonly label: string;
}

// @FollowsBlueprint atom-variant
export function IconButtonLink({
  className,
  variant,
  size,
  icon,
  label,
  ...rest
}: IconButtonLinkProps): JSX.Element {
  return (
    <Link
      aria-label={label}
      title={label}
      className={composeClassName(iconButtonVariants({ variant, size }), 'no-underline', className)}
      {...rest}
    >
      <Icon name={icon} />
    </Link>
  );
}
