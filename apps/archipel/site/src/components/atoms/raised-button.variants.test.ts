import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAYER_COLOURS } from '@domain/game-settings.types';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { describe, expect, it } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE, type RaisedButtonTone } from './raised-button.variants';

const AA_TEXT_CONTRAST = 4.5;
const AA_STATE_CONTRAST = 3;
const PANEL_TONES = ['panel', 'pale'];
const FACE_OF_EACH_TONE: readonly (readonly [RaisedButtonTone, string])[] = [
  ['go', 'face-main'],
  ['paper', 'face-quiet'],
  ['stop', 'face-destructive'],
  ['chosen', 'face-chosen'],
];

const tokens = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../../styles/tokens.css'),
  'utf8',
);

function readFirst(pattern: RegExp, source: string): string {
  const found = pattern.exec(source)?.[1];
  if (found === undefined) throw new Error(`tokens.css holds no ${pattern.source}`);
  return found;
}

function readToken(name: string): string {
  const value = readFirst(new RegExp(`--color-${name}: ([^;]+);`), tokens);
  const isLiteral = value.startsWith('#');
  return isLiteral ? value : readTokenOf(value);
}

function readTokenOf(variable: string): string {
  return readToken(readFirst(/^var\(--color-([a-z-]+)\)$/, variable));
}

function readUtility(name: string): string {
  return readFirst(new RegExp(`@utility ${name} \\{([\\s\\S]*?)\\n\\}`), tokens);
}

function listFacesOf(face: string): readonly string[] {
  const drawn = readFirst(/--face: ([^;]+);/, readUtility(face));
  return face === 'face-quiet' ? PANEL_TONES.map((tone) => readToken(tone)) : [readTokenOf(drawn)];
}

function measureLuminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const share = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return share <= 0.040_45 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function measureContrast(first: string, second: string): number {
  const [darker = 0, lighter = 0] = [measureLuminance(first), measureLuminance(second)].toSorted(
    (left, right) => left - right,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

// @FollowsBlueprint test-pure-unit
describe('RAISED_BUTTON_CLASS_BY_TONE', () => {
  it.each(FACE_OF_EACH_TONE)(
    'raises the %s button and writes its label at 4.5 to 1 or more on every face it takes',
    (tone, face) => {
      const classes = RAISED_BUTTON_CLASS_BY_TONE[tone].split(' ');
      expect(classes).toEqual(expect.arrayContaining(['raised-button', face]));
      const ink = readTokenOf(readFirst(/--face-ink: ([^;]+);/, readUtility(face)));
      for (const drawn of listFacesOf(face)) {
        expect(measureContrast(ink, drawn)).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
      }
    },
  );

  it('writes a disabled label at 4.5 to 1 or more, on a flat face and with no fading', () => {
    const disabled = readUtility('off-face').split('&:disabled')[1] ?? '';
    expect(readUtility('raised-button')).toContain('@apply off-face;');
    expect(disabled).toContain('background: var(--color-off);');
    expect(disabled).toContain('color: var(--color-ink-soft-on-panel);');
    expect(disabled).not.toContain('opacity');
    expect(
      measureContrast(readToken('ink-soft-on-panel'), readToken('off')),
    ).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
  });

  it.each(PLAYER_COLOURS)(
    'writes the name of the %s player at 4.5 to 1 or more on the colour an offer answer keeps',
    (colour) => {
      const { body, ink } = paintPlayerColour(colour);
      expect(measureContrast(readTokenOf(ink), readTokenOf(body))).toBeGreaterThanOrEqual(
        AA_TEXT_CONTRAST,
      );
    },
  );

  it.each(PANEL_TONES)(
    'draws the focus mark of a field at 3 to 1 or more against %s',
    (surface) => {
      expect(measureContrast(readToken('sea'), readToken(surface))).toBeGreaterThanOrEqual(
        AA_STATE_CONTRAST,
      );
    },
  );

  it('turns a quiet button pale inside a white panel, and white again in a pale row of it', () => {
    expect(readUtility('face-quiet')).toContain('--face: var(--quiet-face, var(--color-panel));');
    expect(readUtility('on-panel')).toContain('--quiet-face: var(--color-pale);');
    expect(readUtility('bg-panel-face')).toContain('--quiet-face-on-well: var(--color-panel);');
    expect(readUtility('bg-well')).toContain(
      '--quiet-face: var(--quiet-face-on-well, var(--color-panel));',
    );
  });

  it.each([...PANEL_TONES, 'sun-pale'])(
    'fills a chosen option at 3 to 1 or more against %s',
    (surface) => {
      expect(readUtility('face-chosen')).toContain('--face: var(--color-ink-on-panel);');
      expect(measureContrast(readToken('ink'), readToken(surface))).toBeGreaterThanOrEqual(
        AA_STATE_CONTRAST,
      );
    },
  );

  it.each(['lagoon', 'lagoon-deep'])(
    'reads straight on the sea at 4.5 to 1 or more, on %s',
    (sea) => {
      expect(measureContrast(readToken('ink-on-sea'), readToken(sea))).toBeGreaterThanOrEqual(
        AA_TEXT_CONTRAST,
      );
    },
  );

  it('writes an initial at 4.5 to 1 or more on the disc of a player with no colour', () => {
    expect(measureContrast(readToken('ink'), readToken('shoal-near'))).toBeGreaterThanOrEqual(
      AA_TEXT_CONTRAST,
    );
  });

  it('writes the options left unchosen at 4.5 to 1 or more on their track', () => {
    expect(measureContrast(readToken('ink'), readToken('pale'))).toBeGreaterThanOrEqual(
      AA_TEXT_CONTRAST,
    );
  });
});
