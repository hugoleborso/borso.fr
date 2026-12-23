import { useCallback, useState } from 'react';
import { listPresent } from '../../lib/optional.utils';
import { measureTextWidth, watchTextRoom } from '../../lib/text-room.adapter';
import { hasRoomForEveryName, type MeasuredPoint } from './station-timeline.core';

export interface TimelineNames {
  readonly areAllShown: boolean;
  readonly attachLine: (line: HTMLOListElement | null) => (() => void) | undefined;
}

const NAME_SELECTOR = '[data-point-name]';
const TIME_SELECTOR = '[data-point-time]';

function readPoints(line: HTMLOListElement): readonly MeasuredPoint[] {
  return [...line.children].flatMap((point) => {
    const [time] = point.querySelectorAll(TIME_SELECTOR);
    const timeWidth = Math.max(
      0,
      ...listPresent(time).map((drawn) => measureTextWidth(drawn.textContent, drawn)),
    );
    return [...point.querySelectorAll(NAME_SELECTOR)].map((name) => ({
      name: name.textContent,
      timeWidth,
      measure: (text: string) => measureTextWidth(text, name),
    }));
  });
}

// @FollowsBlueprint hook-stateful-helper
export function useTimelineNames(drawnTexts: string, gap: number): TimelineNames {
  const [areAllShown, setAreAllShown] = useState(false);
  const attachLine = useCallback(
    (line: HTMLOListElement | null) => {
      if (line === null || drawnTexts === '') return undefined;
      const update = () => {
        setAreAllShown(hasRoomForEveryName(readPoints(line), { width: line.clientWidth, gap }));
      };
      update();
      return watchTextRoom(line, update);
    },
    [drawnTexts, gap],
  );
  return { areAllShown, attachLine };
}
