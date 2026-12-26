// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INSTRUMENT_GLYPHS } from './InstrumentGlyphs';
import { INTERFACE_GLYPHS } from './InterfaceGlyphs';

const SITE_MODULES = import.meta.glob([
  '../../**/*.{ts,tsx}',
  '!../../**/*.test.{ts,tsx}',
  '!./InterfaceGlyphs.tsx',
  '!./InstrumentGlyphs.tsx',
]);
const SITE_SOURCES = Object.keys(SITE_MODULES).map((file) =>
  readFileSync(new URL(file, import.meta.url), 'utf8'),
);

const GLYPH_NAMES = [...Object.keys(INTERFACE_GLYPHS), ...Object.keys(INSTRUMENT_GLYPHS)];

function isNamedInSource(glyphName: string): boolean {
  return SITE_SOURCES.some(
    (source) => source.includes(`'${glyphName}'`) || source.includes(`"${glyphName}"`),
  );
}

describe('the icon registry', () => {
  it('reads the site sources it searches', () => {
    expect(SITE_SOURCES.length).toBeGreaterThan(100);
  });

  it.each(GLYPH_NAMES)('has a caller for the %s glyph', (glyphName) => {
    expect(isNamedInSource(glyphName)).toBe(true);
  });
});
