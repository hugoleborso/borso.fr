// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { STAGE_VIEW_KEYS } from '../../lib/stage-geometry.core';
import { STAGE_CONTROLS_ATTRIBUTE } from '../../lib/stage-scene.adapter';
import { STAGE_LAYERS, type StageLayers } from '../../routes/sessions/gear-stage.core';
import { ConcertStage } from './ConcertStage';

const THEMED_INK_PATTERN = /(^|:)(text|bg)-(ink|paper|glass|hover)/;

function renderStage(layers: StageLayers): void {
  render(
    <MemoryRouter>
      <ConcertStage
        bridge={{ attach: () => undefined, show: vi.fn(), fly: vi.fn() }}
        load="ready"
        scenery={{
          selected: null,
          litObjects: null,
          listedObjects: [],
          areCablesShown: true,
          areMusiciansShown: true,
          isBriefVisit: false,
        }}
        labels={[]}
        layers={layers}
        back={{ to: '/sessions', label: 'Sessions' }}
        isFullScreen={false}
        onPick={vi.fn()}
        onLayerToggle={vi.fn()}
        onFullScreenToggle={vi.fn()}
      />
    </MemoryRouter>,
  );
}

// @FollowsBlueprint test-component-render
describe('ConcertStage', () => {
  afterEach(cleanup);

  it('writes every control over the stage in the ink of the stage, whatever the theme of the phone', () => {
    renderStage({ cables: true, names: false, musicians: true });
    const controls = [
      ...screen.getAllByRole('button').filter((button) => button.textContent !== ''),
      screen.getByRole('link', { name: 'Sessions' }),
    ];
    expect(controls).toHaveLength(STAGE_LAYERS.length + STAGE_VIEW_KEYS.length + 1);
    for (const { classList } of controls) {
      expect(classList.contains('text-stage-ink')).toBe(true);
      expect([...classList].filter((name) => THEMED_INK_PATTERN.test(name))).toEqual([]);
    }
  });

  it('turns the colours of a pressed button around, so it does not look like the others', () => {
    renderStage({ cables: true, names: false, musicians: true });
    const [pressed] = screen.getAllByRole('button', { pressed: true });
    expect(pressed?.classList.contains('aria-pressed:bg-stage-ink')).toBe(true);
    expect(pressed?.classList.contains('aria-pressed:text-stage-bg')).toBe(true);
  });

  it('lets a tap through the empty part of its top row, which lies over the way back', () => {
    renderStage({ cables: true, names: true, musicians: true });
    const [topRow] = screen.getAllByRole('group');
    expect(topRow?.classList.contains('pointer-events-none')).toBe(true);
    expect(topRow?.classList.contains('*:pointer-events-auto')).toBe(true);
  });

  it('gives the way back the whole width of its disc', () => {
    renderStage({ cables: true, names: true, musicians: true });
    const link = screen.getByRole('link', { name: 'Sessions' });
    expect(link.classList.contains('w-11')).toBe(true);
    expect(link.classList.contains('min-h-11')).toBe(true);
    expect(link.parentElement?.className).not.toMatch(/(^| )p[xlr]?-/);
  });

  it('stacks its two rows of buttons in one column, so they never meet on a low stage', () => {
    renderStage({ cables: true, names: true, musicians: true });
    const rows = screen.getAllByRole('group');
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((row) => row.parentElement)).size).toBe(1);
    expect(rows[0]?.parentElement?.classList.contains('flex-col')).toBe(true);
    expect(rows.some((row) => row.classList.contains('absolute'))).toBe(false);
    expect(rows.every((row) => row.hasAttribute(STAGE_CONTROLS_ATTRIBUTE))).toBe(true);
    expect(
      screen.getByRole('link', { name: 'Sessions' }).closest(`[${STAGE_CONTROLS_ATTRIBUTE}]`),
    ).not.toBeNull();
  });
});
