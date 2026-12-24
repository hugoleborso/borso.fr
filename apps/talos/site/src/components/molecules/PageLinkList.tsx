import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { composeClassName } from '../atoms/class-name.utils';
import { ScrollingList } from '../atoms/ScrollingList';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';

export interface PageLink {
  readonly href: string;
  readonly path: string;
  readonly label: string;
}

export interface PageLinkListProps {
  readonly links: readonly PageLink[];
  readonly onLongPress: (link: PageLink) => void;
}

function PageLinkChip({
  link,
  onLongPress,
}: {
  readonly link: PageLink;
  readonly onLongPress: (link: PageLink) => void;
}): JSX.Element {
  const press = usePressGesture({ onLongPress: () => onLongPress(link) });
  return (
    <Link
      to={link.href}
      {...press.handlers}
      className={composeClassName(
        'inline-flex items-center min-h-11 px-3 rounded-md border border-line bg-surface text-body-sm text-patina no-underline active:bg-sunk',
        PRESSABLE_CLASS_NAME,
      )}
    >
      {link.label}
    </Link>
  );
}

// @FollowsBlueprint molecule-presentational
export function PageLinkList({ links, onLongPress }: PageLinkListProps): JSX.Element {
  return (
    <ScrollingList className="flex flex-wrap gap-2">
      {links.map((link) => (
        <li key={link.href}>
          <PageLinkChip link={link} onLongPress={onLongPress} />
        </li>
      ))}
    </ScrollingList>
  );
}
