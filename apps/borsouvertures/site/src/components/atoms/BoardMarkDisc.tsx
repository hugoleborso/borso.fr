import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardMarkBox, BoardMarkTone } from './board-mark.utils';
import { selectBoardMarkLook } from './board-mark-look.core';

interface BoardMarkDiscProps {
  tone: BoardMarkTone;
  box: BoardMarkBox;
}

// @FollowsBlueprint atom-lookup-variants
export function BoardMarkDisc({ tone, box }: BoardMarkDiscProps) {
  const { t } = useTranslation();
  const look = selectBoardMarkLook(tone);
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
        data-floats-over
        style={place}
      >
        <path d={look.glyphPath} />
      </svg>
    </>
  );
}
