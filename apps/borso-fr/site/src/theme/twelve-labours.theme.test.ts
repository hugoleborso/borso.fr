import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as twelveLaboursTheme from './twelve-labours.theme';

const TOKEN_REFERENCE = /^var\((--color-labours-[a-z-]+)\)$/u;
const TOKENS_STYLESHEET = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../styles/tokens.css'),
  'utf8',
);

function readReferencedToken(colour: string): string | null {
  return TOKEN_REFERENCE.exec(colour)?.[1] ?? null;
}

// @FollowsBlueprint test-artifact-audit
describe('the colours the twelve labours page picks at runtime', () => {
  it('names each one as a token of the twelve labours, declared in the token stylesheet', () => {
    const colours = Object.values(twelveLaboursTheme);
    const referencedTokens = colours.map(readReferencedToken);

    expect(colours.length).toBeGreaterThan(0);
    expect(referencedTokens).not.toContain(null);
    expect(
      referencedTokens.filter((token) => !TOKENS_STYLESHEET.includes(`${String(token)}:`)),
    ).toEqual([]);
  });
});
