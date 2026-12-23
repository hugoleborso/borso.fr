import clsx from 'clsx';
import type { ReactNode } from 'react';
import { navigate } from '../../lib/navigation';

export type TextLinkLook = 'default' | 'header';

const TEXT_LINK_CLASS =
  'flex min-h-11 items-center font-mono text-ink underline underline-offset-4';

const CLASS_BY_LOOK: Readonly<Record<TextLinkLook, string>> = {
  default: 'text-[12px] uppercase',
  header: 'text-[11px]',
};

interface TextLinkProps {
  readonly href: string;
  readonly look?: TextLinkLook;
  readonly onFollow?: (href: string) => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-lookup-variants
export function TextLink({ href, look = 'default', onFollow = navigate, children }: TextLinkProps) {
  return (
    <a
      href={href}
      className={clsx(TEXT_LINK_CLASS, CLASS_BY_LOOK[look])}
      onClick={(event) => {
        event.preventDefault();
        onFollow(href);
      }}
    >
      {children}
    </a>
  );
}
