import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from './raised-button.variants';

const AA_TEXT_CONTRAST = 4.5;
const tokens = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../../styles/tokens.css'),
  'utf8',
);

function readToken(name: string): string {
  const found = new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(tokens);
  if (found?.[1] === undefined) throw new Error(`no colour token ${name}`);
  return found[1];
}

function toChannels(hex: string): readonly number[] {
  return [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
}

function mixChannels(ofFirst: number, first: string, second: string): readonly number[] {
  const secondChannels = toChannels(second);
  return toChannels(first).map(
    (channel, index) => channel * ofFirst + (secondChannels[index] ?? 0) * (1 - ofFirst),
  );
}

function measureLuminance(channels: readonly number[]): number {
  const [red = 0, green = 0, blue = 0] = channels.map((channel) => {
    const share = channel / 255;
    return share <= 0.040_45 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function measureContrast(first: readonly number[], second: readonly number[]): number {
  const [darker = 0, lighter = 0] = [measureLuminance(first), measureLuminance(second)].sort(
    (left, right) => left - right,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

// @FollowsBlueprint test-pure-unit
describe('RAISED_BUTTON_CLASS_BY_TONE', () => {
  it('draws the primary button as the artboards do, ink on a green gradient inside a 2 px edge', () => {
    expect(RAISED_BUTTON_CLASS_BY_TONE.go.split(' ')).toEqual(
      expect.arrayContaining(['bg-go-raised', 'border-2', 'border-go-edge', 'text-go-ink']),
    );
    expect(RAISED_BUTTON_CLASS_BY_TONE.go).not.toContain('bg-yes');
    expect(RAISED_BUTTON_CLASS_BY_TONE.go).not.toContain('opacity');
    expect(
      ['go-light', 'go', 'go-edge', 'go-ink'].map((name) => readToken(name).toUpperCase()),
    ).toStrictEqual(['#86C766', '#57A23B', '#2F4A1A', '#13290A']);
  });

  it('keeps the primary label at 4.5 to 1 on both ends of its gradient, enabled and disabled', () => {
    const ink = toChannels(readToken('go-ink'));
    const parchment = readToken('parchment');
    const enabled = [readToken('go-light'), readToken('go')].map(toChannels);
    const disabled = [readToken('go-light'), readToken('go')].map((stop) =>
      mixChannels(0.45, stop, parchment),
    );
    expect(tokens).toContain(
      'color-mix(in srgb, var(--color-go-light) 45%, var(--color-parchment))',
    );
    expect(tokens).toContain('color-mix(in srgb, var(--color-go) 45%, var(--color-parchment))');
    expect(RAISED_BUTTON_CLASS_BY_TONE.go).toContain('disabled:bg-go-raised-idle');
    const ratios = [...enabled, ...disabled].map((background) => measureContrast(ink, background));
    expect(ratios.every((ratio) => ratio >= AA_TEXT_CONTRAST)).toBe(true);
  });

  it('draws the secondary button as the raised parchment button of artboard C-compte', () => {
    expect(RAISED_BUTTON_CLASS_BY_TONE.paper.split(' ')).toEqual(
      expect.arrayContaining([
        'bg-parchment',
        'border-[1.5px]',
        'border-parchment-edge',
        'shadow-panel',
        'text-ink',
      ]),
    );
    expect(readToken('parchment-edge').toUpperCase()).toBe('#7A5530');
  });

  it('keeps the disabled secondary label at 4.5 to 1 on the sunk parchment it falls back to', () => {
    expect(RAISED_BUTTON_CLASS_BY_TONE.paper.split(' ')).toEqual(
      expect.arrayContaining(['disabled:bg-parchment-sunk', 'disabled:text-ink-soft']),
    );
    expect(RAISED_BUTTON_CLASS_BY_TONE.paper).not.toContain('opacity');
    const ink = toChannels(readToken('ink-soft'));
    const ratios = ['parchment-sunk-light', 'parchment-sunk'].map((name) =>
      measureContrast(ink, toChannels(readToken(name))),
    );
    expect(ratios.every((ratio) => ratio >= AA_TEXT_CONTRAST)).toBe(true);
  });
});
