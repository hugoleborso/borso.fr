import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';

export interface SearchResultRowProps {
  readonly href: string;
  readonly title: string;
  readonly path: string;
  readonly excerpt: string | null;
  readonly onLongPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function SearchResultRow({
  href,
  title,
  path,
  excerpt,
  onLongPress,
}: SearchResultRowProps): JSX.Element {
  const press = usePressGesture({ onLongPress });
  return (
    <li className="border-b border-line last:border-b-0">
      <Link
        to={href}
        {...press.handlers}
        className={composeClassName(
          'flex items-center gap-3 min-h-13 py-3 no-underline text-ink',
          PRESSABLE_CLASS_NAME,
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="m-0 text-body-sm font-bold line-clamp-2" title={title}>
            {title}
          </p>
          <p className="m-0 mt-0.5 font-mono text-mono-sm text-ink-muted truncate">{path}</p>
          {excerpt === null ? null : (
            <p className="m-0 mt-1 text-caption text-ink-soft line-clamp-2">{excerpt}</p>
          )}
        </div>
        <Icon name="chevron" size={16} className="text-ink-faint" />
      </Link>
    </li>
  );
}
