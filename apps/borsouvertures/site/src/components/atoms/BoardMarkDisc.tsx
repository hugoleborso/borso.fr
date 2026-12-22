import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardMarkBox, BoardMarkTone } from './board-mark.utils';

interface BoardMarkDiscProps {
  tone: BoardMarkTone;
  box: BoardMarkBox;
}

interface MarkLook {
  discClass: string;
  ringClass: string;
  lateRingClass: string;
  glyphPath: string;
  labelKey: 'board.mark.recalled' | 'board.mark.missed';
}

const MARK_CLASS =
  'pointer-events-none absolute z-10 rounded-badge outline-3 outline-mark-ring animate-board-mark-in';

const RING_CLASS =
  'pointer-events-none absolute z-5 aspect-square rounded-badge border-4 motion-reduce:hidden';

const LOOK_BY_TONE: Record<BoardMarkTone, MarkLook> = {
  recalled: {
    discClass: MARK_CLASS + ' bg-recalled text-on-recalled',
    ringClass: RING_CLASS + ' border-recalled animate-board-ring',
    lateRingClass: RING_CLASS + ' border-shard-first opacity-0 animate-board-ring-late',
    glyphPath: 'M6.5 12.5l3.7 3.7 7.3-8',
    labelKey: 'board.mark.recalled',
  },
  missed: {
    discClass: MARK_CLASS + ' bg-missed text-on-missed',
    ringClass: 'hidden',
    lateRingClass: 'hidden',
    glyphPath: 'M8 8l8 8M16 8l-8 8',
    labelKey: 'board.mark.missed',
  },
};

// @FollowsBlueprint atom-lookup-variants
export function BoardMarkDisc({ tone, box }: BoardMarkDiscProps) {
  const { t } = useTranslation();
  const look = LOOK_BY_TONE[tone];
  const place: CSSProperties = {
    left: `${box.leftPercent}%`,
    top: `${box.topPercent}%`,
    width: `${box.sizePercent}%`,
  };
  return (
    <>
      <span aria-hidden="true" className={look.ringClass} style={place} />
      <span aria-hidden="true" className={look.lateRingClass} style={place} />
      <svg
        role="img"
        aria-label={t(look.labelKey)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={look.discClass}
        style={place}
      >
        <path d={look.glyphPath} />
      </svg>
    </>
  );
}
