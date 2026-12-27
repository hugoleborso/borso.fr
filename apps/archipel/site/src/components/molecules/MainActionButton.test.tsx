import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MainActionButton } from './MainActionButton';

const BASE = {
  concept: 'action.vote-done',
  label: 'Fini',
  colour: null,
  tally: '1/3',
  isLabelHidden: false,
  onPress: vi.fn(),
} as const;

// @FollowsBlueprint test-component-render
describe('MainActionButton', () => {
  it('writes its label and its count, and hides the label alone when the room is short', () => {
    const whole = renderToStaticMarkup(<MainActionButton {...BASE} />);
    const short = renderToStaticMarkup(<MainActionButton {...BASE} isLabelHidden />);
    expect(whole).toContain('<span>Fini</span>');
    expect(short).toContain('<span class="sr-only">Fini</span>');
    for (const markup of [whole, short]) expect(markup).toContain('1/3');
  });

  it('is off when it has nothing to send', () => {
    const off = renderToStaticMarkup(<MainActionButton {...BASE} onPress={undefined} />);
    expect(off).toContain('disabled=""');
    expect(renderToStaticMarkup(<MainActionButton {...BASE} />)).not.toContain('disabled=""');
  });
});
