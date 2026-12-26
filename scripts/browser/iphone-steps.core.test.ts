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
      'install My App',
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
      { verb: 'install', argument: 'My App' },
      { verb: 'rotate', orientation: 'landscape' },
      { verb: 'pause', milliseconds: 500 },
      { verb: 'shot', argument: '01-start' },
    ]);
  });

  it.each([
    'tap',
    'install',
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

describe('parseSteps with install', () => {
  it('refuses to open a page once the app runs from the home screen', () => {
    expect(() => parseSteps('open https://a.fr\ninstall A\nopen https://b.fr')).toThrow(
      'install closes Safari, so every open comes before it',
    );
  });

  it('takes several opens before the install', () => {
    expect(parseSteps('open https://a.fr\nopen https://b.fr\ninstall B')).toHaveLength(3);
  });

  it('takes a script that ends on an open when nothing is installed', () => {
    expect(parseSteps('pause 1\nopen https://a.fr')).toHaveLength(2);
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
