// @vitest-environment jsdom
import { PLAYER_COLOURS } from '@domain/game-settings.types';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RobotFace } from './RobotFace';

afterEach(cleanup);

function readHead({ container }: ReturnType<typeof render>): SVGRectElement | null {
  return container.querySelector('rect[rx="9"]');
}

// @FollowsBlueprint test-component-render
describe('RobotFace', () => {
  it.each(PLAYER_COLOURS)('paints its head in the colour of the %s seat', (colour) => {
    const face = render(<RobotFace colour={colour} size={30} />);
    const { body, ink } = paintPlayerColour(colour);
    const mouth = face.container.querySelector<SVGPathElement>('path[stroke-linecap]');
    expect(readHead(face)?.style.fill).toBe(body);
    expect(mouth?.style.stroke).toBe(ink);
    expect(face.container.querySelector('svg')?.dataset.robotFace).toBe(colour);
  });

  it('rims the white head alone, which has no edge on a white panel', () => {
    const rimmed = PLAYER_COLOURS.filter((colour) => {
      const face = render(<RobotFace colour={colour} size={30} />);
      return readHead(face)?.getAttribute('class') === 'stroke-robot-rim';
    });
    expect(rimmed).toStrictEqual(['white']);
  });

  it('takes the colour of the sea for a robot of no seat, at the size asked, unspoken', () => {
    const face = render(<RobotFace colour={null} size={22} className="shrink-0" />);
    const drawing = face.container.querySelector('svg');
    expect(readHead(face)?.style.fill).toBe('var(--color-lagoon)');
    expect(drawing?.getAttribute('width')).toBe('22');
    expect(drawing?.getAttribute('height')).toBe('22');
    expect(drawing?.getAttribute('class')).toBe('shrink-0');
    expect(drawing?.getAttribute('aria-hidden')).toBe('true');
    expect(drawing?.dataset.robotFace).toBe('any');
  });
});
