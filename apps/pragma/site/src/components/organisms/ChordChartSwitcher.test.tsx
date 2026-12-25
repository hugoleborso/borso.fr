// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { stubLayout } from '../molecules/layout.test-utils';
import { ChordChartSwitcher, type SwitchableChart } from './ChordChartSwitcher';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const INSTRUMENTS = [
  { id: 'guitar', name: 'Guitare' },
  { id: 'piano', name: 'Clavier' },
];
const EVERY_INSTRUMENT: SwitchableChart = { kind: 'chordpro', instrumentIds: [], label: null };
const GUITAR_SOLO: SwitchableChart = { kind: 'pdf', instrumentIds: ['guitar'], label: 'Solo' };

function listTabs(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[role=tab]')];
}

// @FollowsBlueprint test-component-render
describe('ChordChartSwitcher', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('names one pill per chart in one word, the shown one selected', () => {
    act(() => {
      root.render(
        <ChordChartSwitcher
          charts={[EVERY_INSTRUMENT, GUITAR_SOLO]}
          instruments={INSTRUMENTS}
          shownIndex={1}
          onPick={vi.fn()}
        />,
      );
    });
    expect(document.querySelector('[role=tablist]')?.getAttribute('aria-label')).toBe(
      'Charts of this song',
    );
    expect(listTabs().map((tab) => tab.textContent)).toEqual(['Chords', 'Guitare']);
    expect(listTabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'true']);
  });

  it('answers the index of the pill tapped', () => {
    const onPick = vi.fn();
    act(() => {
      root.render(
        <ChordChartSwitcher
          charts={[EVERY_INSTRUMENT, GUITAR_SOLO]}
          instruments={INSTRUMENTS}
          shownIndex={1}
          onPick={onPick}
          tone="stage"
        />,
      );
    });
    act(() => {
      listTabs()[0]?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      listTabs()[0]?.click();
    });
    expect(onPick).toHaveBeenCalledWith(0);
  });

  it.each(['paper', 'stage'] as const)(
    'offers a select in place of pills that do not fit on one line, on %s',
    (tone) => {
      const restoreLayout = stubLayout({ clientWidth: 291, scrollWidth: 653 });
      const onPick = vi.fn();
      act(() => {
        root.render(
          <ChordChartSwitcher
            charts={[EVERY_INSTRUMENT, GUITAR_SOLO]}
            instruments={INSTRUMENTS}
            shownIndex={1}
            onPick={onPick}
            tone={tone}
          />,
        );
      });
      const select = container.querySelector('select');
      if (select === null) throw new Error('no select');
      expect([...select.options].map((option) => option.text)).toEqual(['Chords', 'Guitare']);
      select.value = '0';
      act(() => {
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect(onPick).toHaveBeenCalledExactlyOnceWith(0);
      expect(select.parentElement?.classList.contains('bg-stage-bg')).toBe(tone === 'stage');
      restoreLayout();
    },
  );

  it('draws nothing for a song with one chart', () => {
    act(() => {
      root.render(
        <ChordChartSwitcher
          charts={[EVERY_INSTRUMENT]}
          instruments={INSTRUMENTS}
          shownIndex={0}
          onPick={vi.fn()}
        />,
      );
    });
    expect(container.innerHTML).toBe('');
  });
});
