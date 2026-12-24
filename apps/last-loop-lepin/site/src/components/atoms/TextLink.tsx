import type { ReactNode } from 'react';
import { navigate } from '../../lib/navigation';
import { TEXT_LINK_CLASS_BY_LOOK, type TextLinkLook } from './text-link-styles';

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
      className={TEXT_LINK_CLASS_BY_LOOK[look]}
      onClick={(event) => {
        event.preventDefault();
        onFollow(href);
      }}
    >
      {children}
    </a>
  );
}
