import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const COMPONENT_MODULES = import.meta.glob([
  '../components/**/*.tsx',
  '!../components/**/*.test.tsx',
]);
const TOKENS = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'tokens.css'), 'utf8');

// @FollowsBlueprint test-pure-unit
describe('the text of every screen', () => {
  it('breaks a web address that is longer than its line, so no page moves sideways', () => {
    const body = /\n {2}body \{([^}]*)\}/.exec(TOKENS)?.[1];
    expect(body).toContain('overflow-wrap: anywhere;');
  });

  it('keeps that rule in every component', () => {
    const overriding = Object.keys(COMPONENT_MODULES).filter((file) =>
      /\bbreak-words\b/.test(readFileSync(new URL(file, import.meta.url), 'utf8')),
    );
    expect(overriding).toStrictEqual([]);
  });
});
