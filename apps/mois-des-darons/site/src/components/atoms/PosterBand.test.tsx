import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PosterBand } from './PosterBand';

const PERCENT = 100;
const BAND_HEIGHT = 320;
const SMALLEST_PHONE_WIDTH = 320;
const PHONE_WIDTH = 375;
const SIDE_MARGINS = 2 * 20;

function readShares(text: string): { ofHeight: number; ofWidth: number } {
  const found = /text-\[min\((?<height>[\d.]+)cqh,(?<width>[\d.]+)cqw\)\]/u.exec(
    screen.getByText(text).className,
  );
  return {
    ofHeight: Number(found?.groups?.height) / PERCENT,
    ofWidth: Number(found?.groups?.width) / PERCENT,
  };
}

// @FollowsBlueprint test-component-render
describe('PosterBand', () => {
  it.each([
    { size: 'words', text: '1er janvier', widthInEms: 3.2 },
    { size: 'poster', text: '+100', widthInEms: 1.77 },
  ] as const)(
    'writes "$text" whole on the smallest phone, and at its full size on the next one',
    ({ size, text, widthInEms }) => {
      render(<PosterBand size={size}>{text}</PosterBand>);
      const { ofHeight, ofWidth } = readShares(text);
      expect(ofWidth * SMALLEST_PHONE_WIDTH * widthInEms).toBeLessThanOrEqual(
        SMALLEST_PHONE_WIDTH - SIDE_MARGINS,
      );
      expect(ofWidth * PHONE_WIDTH).toBeGreaterThanOrEqual(ofHeight * BAND_HEIGHT);
    },
  );
});
