import { useState } from 'react';
import { measureTextWidth, watchTextRoom } from '../../lib/text-room.adapter';
import { hasRoomForEveryName, type MeasuredPoint } from './station-timeline.core';

export interface TimelineNames {
  readonly areAllShown: boolean;
  readonly attachLine: (line: HTMLOListElement) => () => void;
}

const NAME_SELECTOR = '[data-point-name]';
const TIME_SELECTOR = '[data-point-time]';

function readPoints(line: HTMLOListElement): readonly MeasuredPoint[] {
  return [...line.children].flatMap((point) => {
    const times = [...point.querySelectorAll(TIME_SELECTOR)];
    const timeWidth = times.reduce(
      (width, time) => width + measureTextWidth(time.textContent, time),
      0,
    );
    return [...point.querySelectorAll(NAME_SELECTOR)].map((name) => ({
      name: name.textContent,
      timeWidth,
      measure: (text: string) => measureTextWidth(text, name),
    }));
  });
}

// @FollowsBlueprint hook-stateful-helper
export function useTimelineNames(gap: number): TimelineNames {
  const [areAllShown, setAreAllShown] = useState(false);
  const attachLine = (line: HTMLOListElement) => {
    const update = () => {
      const { width } = line.getBoundingClientRect();
      setAreAllShown(hasRoomForEveryName(readPoints(line), { width, gap }));
    };
    update();
    return watchTextRoom(line, update);
  };
  return { areAllShown, attachLine };
}
