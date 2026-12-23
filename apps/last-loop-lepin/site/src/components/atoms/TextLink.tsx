import type { ReactNode } from 'react';
import { navigate } from '../../lib/navigation';
import { TEXT_LINK_CLASS } from './text-link-styles';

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
