import { describe, expect, it } from 'vitest';
import { parseSteps, readField } from './iphone-steps.core.ts';

describe('parseSteps', () => {
  it('reads one step a line, and skips blank lines and comments', () => {
    const script = [
      '# sign in',
      'open https://example.com/a b',
      '',
      '  tap text=Se connecter  ',
      'type mot de passe',
      'press Not Now',
      'eval innerHeight',
      'rotate landscape',
      'pause 500',
      'shot 01-start',
    ].join('\n');
    expect(parseSteps(script)).toEqual([
      { verb: 'open', argument: 'https://example.com/a b' },
      { verb: 'tap', argument: 'text=Se connecter' },
      { verb: 'type', argument: 'mot de passe' },
      { verb: 'press', argument: 'Not Now' },
      { verb: 'eval', argument: 'innerHeight' },
      { verb: 'rotate', orientation: 'landscape' },
      { verb: 'pause', milliseconds: 500 },
      { verb: 'shot', argument: '01-start' },
    ]);
  });

  it.each([
    'tap',
    'swim far',
    'swim landscape',
    'swim 500',
    'swim',
    'shot ../out',
    'shot',
    'shot a b',
    'rotate left',
    'pause soon',
    'pause 5s',
    'pause a5',
  ])('refuses the step "%s", with its line', (line) => {
    expect(() => parseSteps(line)).toThrow(`cannot read the step: ${line}`);
  });
});

describe('readField', () => {
  it('reads a key of an object, and nothing elsewhere', () => {
    expect(readField({ a: 1 }, 'a')).toBe(1);
    expect(readField({ a: 1 }, 'b')).toBeUndefined();
    expect(readField(null, 'a')).toBeUndefined();
    expect(readField('text', 'length')).toBeUndefined();
  });
});
