import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { navigate } from '../../lib/navigation';

export type ActionLinkVariant = 'primary' | 'secondary' | 'compact';

const ACTION_LINK_BASE_CLASS =
  'flex min-h-12 items-center justify-between gap-2 border-2 border-ink font-display font-black uppercase no-underline';

const ACTION_LINK_CLASS_BY_VARIANT: Readonly<Record<ActionLinkVariant, string>> = {
  primary: 'bg-rust px-4 text-[20px] text-on-rust',
  secondary: 'bg-bg-elev px-4 text-[20px] text-ink short:px-3 short:text-[16px]',
  compact:
    'bg-bg-elev px-3 text-[16px] leading-tight text-ink max-[374px]:px-1 max-[374px]:text-[13px]',
};

interface ActionLinkProps {
  readonly href: string;
  readonly variant?: ActionLinkVariant;
  readonly isExternal?: boolean;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-lookup-variants
export function ActionLink({
  href,
  variant = 'primary',
  isExternal = false,
  children,
}: ActionLinkProps) {
  const className = clsx(ACTION_LINK_BASE_CLASS, ACTION_LINK_CLASS_BY_VARIANT[variant]);
  if (isExternal) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <a
      href={href}
      className={className}
      onClick={(event) => {
        event.preventDefault();
        navigate(href);
      }}
    >
      {children}
      <Show when={variant !== 'compact'}>
        <Icon name="arrow-right" />
      </Show>
    </a>
  );
}
