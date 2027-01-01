import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { BRING_IN_SIGHT_SCRIPT, parseSteps, readField } from './iphone-steps.core.ts';

describe('BRING_IN_SIGHT_SCRIPT', () => {
  const VISIBLE_HEIGHT = 404;
  const FIELD_HEIGHT = 44;

  function bringInSight(topsInTurn: readonly number[]): { isInSight: unknown; scrolls: object[] } {
    const tops = [...topsInTurn];
    const scrolls: object[] = [];
    const element = {
      getBoundingClientRect: () => ({ top: tops.shift(), height: FIELD_HEIGHT }),
      scrollIntoView: (options: object) => scrolls.push({ ...options }),
    };
    const isInSight: unknown = runInNewContext(`${BRING_IN_SIGHT_SCRIPT}(element)`, {
      element,
      visualViewport: { offsetTop: 212, height: VISIBLE_HEIGHT },
    });
    return { isInSight, scrolls };
  }

  it.each([30, 114, -21, 381])(
    'leaves a target at %i px of the visible screen where it is, on a page iOS has slid',
    (top) => {
      expect(bringInSight([top, top])).toEqual({ isInSight: true, scrolls: [] });
    },
  );

  it.each([442, 382, -22])('scrolls to a target hidden at %i px', (top) => {
    expect(bringInSight([top, 180])).toEqual({ isInSight: true, scrolls: [{ block: 'center' }] });
  });

  it('says that a target stays hidden when the scroll does not bring it back', () => {
    expect(bringInSight([442, 442])).toMatchObject({ isInSight: false });
  });
});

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
      'leave 3000',
      'pinch 2.5',
      'pinch 0.5 75,20',
      'drag 50,30 40,85',
      'drag 5,3 4,8 02-held',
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
      { verb: 'leave', milliseconds: 3000 },
      { verb: 'pinch', scale: 2.5, center: { x: 50, y: 35 } },
      { verb: 'pinch', scale: 0.5, center: { x: 75, y: 20 } },
      { verb: 'drag', from: { x: 50, y: 30 }, to: { x: 40, y: 85 }, heldShot: undefined },
      { verb: 'drag', from: { x: 5, y: 3 }, to: { x: 4, y: 8 }, heldShot: '02-held' },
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
    'leave soon',
    'pinch',
    'pinch 0',
    'pinch wide',
    'pinch a2',
    'pinch 2 50',
    'pinch 2 50,35 9',
    'drag 50,30',
    'drag 50,30 50,120',
    'drag a50,30 50,80',
    'drag 50,30 50,80 ../out',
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
