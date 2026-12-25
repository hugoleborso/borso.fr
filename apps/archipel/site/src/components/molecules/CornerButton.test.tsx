import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CornerButton } from './CornerButton';

// @FollowsBlueprint test-component-render
describe('CornerButton', () => {
  it('measures 88 px from the wide table up and 64 px below, with a larger mark on the wide one', () => {
    const base = { concept: 'die.1', label: 'roll', colour: null, clock: null } as const;
    const narrow = renderToStaticMarkup(<CornerButton {...base} />);
    const wide = renderToStaticMarkup(<CornerButton {...base} isWide />);
    for (const markup of [narrow, wide]) expect(markup).toMatch(/h-16 w-16 .*lg:h-22 lg:w-22/);
    expect(narrow).toContain('width="30"');
    expect(wide).toContain('width="44"');
    const tally = '1/3';
    expect(renderToStaticMarkup(<CornerButton {...base} tally={tally} />)).toContain('width="24"');
    expect(renderToStaticMarkup(<CornerButton {...base} tally={tally} isWide />)).toContain(
      'width="34"',
    );
  });
});
