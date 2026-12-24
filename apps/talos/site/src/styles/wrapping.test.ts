import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const TOKENS = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'tokens.css'), 'utf8');

// @FollowsBlueprint test-pure-unit
describe('the text of every screen', () => {
  it('breaks a web address that is longer than its line, so no page moves sideways', () => {
    const body = /\n {2}body \{([^}]*)\}/.exec(TOKENS)?.[1];
    expect(body).toContain('overflow-wrap: anywhere;');
  });

  it('keeps that rule in every component', () => {
    const sources = import.meta.glob<string>('../components/**/*.tsx', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const overriding = Object.entries(sources)
      .filter(([file, source]) => !file.endsWith('.test.tsx') && /\bbreak-words\b/.test(source))
      .map(([file]) => file);
    expect(overriding).toStrictEqual([]);
  });
});
