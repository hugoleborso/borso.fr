import type { ReactNode } from 'react';
import { navigate } from '../../lib/navigation';

const TEXT_LINK_CLASS =
  'flex min-h-11 items-center font-mono text-[12px] uppercase text-ink underline underline-offset-4';

interface TextLinkProps {
  readonly href: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function TextLink({ href, children }: TextLinkProps) {
  return (
    <a
      href={href}
      className={TEXT_LINK_CLASS}
      onClick={(event) => {
        event.preventDefault();
        navigate(href);
      }}
    >
      {children}
    </a>
  );
}
