// @vitest-environment jsdom
import { KeyboardSensor, MouseSensor, TouchSensor } from '@dnd-kit/core';
import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useLongPressDragSensors } from './drag-sensors.hook';

// @FollowsBlueprint test-query-hook
it('lifts a row after a short mouse move, a long press, or the keys it is given', () => {
  const keyboard = { keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] } };

  const { result } = renderHook(() => useLongPressDragSensors(keyboard));

  expect(result.current).toEqual([
    { sensor: MouseSensor, options: { activationConstraint: { distance: 6 } } },
    { sensor: TouchSensor, options: { activationConstraint: { delay: 200, tolerance: 8 } } },
    { sensor: KeyboardSensor, options: keyboard },
  ]);
});
