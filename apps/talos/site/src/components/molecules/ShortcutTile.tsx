import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon, type IconName } from '../atoms/Icon';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';

export interface ShortcutCountText {
  readonly text: string;
  readonly isZero: boolean;
}

export interface ShortcutTileProps {
  readonly to: string;
  readonly icon: IconName;
  readonly label: string;
  readonly counts: readonly ShortcutCountText[] | null;
  readonly onLongPress?: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ShortcutTile({
  to,
  icon,
  label,
  counts,
  onLongPress,
}: ShortcutTileProps): JSX.Element {
  const press = usePressGesture(onLongPress === undefined ? {} : { onLongPress });
  return (
    <Link
      to={to}
      {...press.handlers}
      className={composeClassName(
        'flex items-center gap-2.5 min-h-14 px-3 py-2 rounded-md border border-line bg-surface text-ink no-underline',
        PRESSABLE_CLASS_NAME,
      )}
    >
      <Icon name={icon} size={20} className="text-patina" />
      <span className="flex flex-col min-w-0">
        <span className="text-body-sm font-semibold truncate">{label}</span>
        {counts === null ? null : (
          <span className="text-caption text-ink-muted truncate">
            {counts.map((count, index) => (
              <span key={count.text} className={count.isZero ? 'text-ink-faint' : undefined}>
                {index === 0 ? null : ' · '}
                {count.text}
              </span>
            ))}
          </span>
        )}
      </span>
    </Link>
  );
}
