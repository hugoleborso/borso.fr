import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const TOKENS = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'tokens.css'), 'utf8');
const WEATHER_TOKENS = ['weather-green', 'weather-orange', 'weather-red'] as const;
const MINIMUM_CONTRAST = 3;
const HEX_CHANNEL_PATTERN = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const LINEAR_THRESHOLD = 0.039_28;
const LUMINANCE_OFFSET = 0.05;

function readThemePair(token: string): readonly [string, string] {
  const match = new RegExp(
    `--color-${token}: light-dark\\((#[0-9a-f]{6}), (#[0-9a-f]{6})\\);`,
    'i',
  ).exec(TOKENS);
  if (match?.[1] === undefined || match[2] === undefined) {
    throw new Error(`tokens.css declares no light-dark pair for ${token}`);
  }
  return [match[1], match[2]];
}

function linearise(channel: string): number {
  const value = Number.parseInt(channel, 16) / 255;
  return value <= LINEAR_THRESHOLD ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function readLuminance(hex: string): number {
  const channels = HEX_CHANNEL_PATTERN.exec(hex);
  if (channels?.[1] === undefined || channels[2] === undefined || channels[3] === undefined) {
    throw new Error(`${hex} is not a six digit colour`);
  }
  return (
    0.2126 * linearise(channels[1]) +
    0.7152 * linearise(channels[2]) +
    0.0722 * linearise(channels[3])
  );
}

function measureContrast(foreground: string, background: string): number {
  const [lighter, darker] = [readLuminance(foreground), readLuminance(background)].toSorted(
    (left, right) => right - left,
  );
  return ((lighter ?? 0) + LUMINANCE_OFFSET) / ((darker ?? 0) + LUMINANCE_OFFSET);
}

describe('the weather tokens', () => {
  const [lightSurface, darkSurface] = readThemePair('surface');

  it.each(WEATHER_TOKENS)(
    'keep %s at 3 to 1 or more against the surface in both themes',
    (token) => {
      const [light, dark] = readThemePair(token);
      expect(measureContrast(light, lightSurface)).toBeGreaterThanOrEqual(MINIMUM_CONTRAST);
      expect(measureContrast(dark, darkSurface)).toBeGreaterThanOrEqual(MINIMUM_CONTRAST);
    },
  );
});
