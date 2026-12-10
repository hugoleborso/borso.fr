import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { KindDot } from '../atoms/KindDot';
import { composeClassName } from '../atoms/class-name.utils';
import type { PressGestureHandlers } from '../../lib/press-gesture.hook';
import { PRESSABLE_CLASS_NAME } from '../../lib/press-gesture.hook';

export interface GraphChipProps {
  readonly colorVariable: string;
  readonly title: string;
  readonly detail: string;
  readonly action?: string;
  readonly accessibleName?: string;
  readonly href?: string;
  readonly pressHandlers?: PressGestureHandlers;
  readonly onSelect?: () => void;
}

const CHIP_CLASS_NAME =
  'flex items-center gap-2 w-full min-h-11 px-3 py-1.5 rounded-lg bg-surface text-left text-ink no-underline font-[inherit] cursor-pointer';

function ChipContent({
  colorVariable,
  title,
  detail,
  action,
}: Pick<GraphChipProps, 'colorVariable' | 'title' | 'detail' | 'action'>): JSX.Element {
  return (
    <>
      <KindDot colorVariable={colorVariable} />
      <span className="min-w-0 flex-1">
        <span className="block text-body-sm font-semibold truncate">{title}</span>
        <span className="block text-caption text-ink-muted truncate">{detail}</span>
      </span>
      {action === undefined ? null : (
        <span className="shrink-0 text-caption font-semibold text-patina">{action}</span>
      )}
    </>
  );
}

// @FollowsBlueprint molecule-presentational
export function GraphChip({
  colorVariable,
  title,
  detail,
  action,
  accessibleName,
  href,
  pressHandlers,
  onSelect,
}: GraphChipProps): JSX.Element {
  const content = (
    <ChipContent colorVariable={colorVariable} title={title} detail={detail} action={action} />
  );
  return href === undefined ? (
    <button
      type="button"
      aria-label={accessibleName}
      onClick={onSelect}
      className={composeClassName(CHIP_CLASS_NAME, 'border border-line')}
    >
      {content}
    </button>
  ) : (
    <Link
      to={href}
      {...pressHandlers}
      className={composeClassName(
        CHIP_CLASS_NAME,
        'border-[1.5px] border-ink',
        PRESSABLE_CLASS_NAME,
      )}
    >
      {content}
    </Link>
  );
}
