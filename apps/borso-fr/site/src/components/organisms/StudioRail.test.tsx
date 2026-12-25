// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, type Mock, vi } from 'vitest';
import type { AnimationMode } from '../../art/mondrian/animation.core';
import { CUSTOM_DEFAULTS, PALETTES, type PaletteKey } from '../../art/mondrian/palettes.utils';
import { i18next } from '../../i18n/i18n';
import { StudioRail } from './StudioRail';

interface RailSpies {
  onPaletteKeyChange: Mock<(nextPaletteKey: PaletteKey) => void>;
  onAnimationModeChange: Mock<(nextMode: AnimationMode) => void>;
}

function renderRail(paletteKey: PaletteKey = 'classic'): RailSpies {
  const spies: RailSpies = {
    onPaletteKeyChange: vi.fn<(nextPaletteKey: PaletteKey) => void>(),
    onAnimationModeChange: vi.fn<(nextMode: AnimationMode) => void>(),
  };
  render(
    <StudioRail
      isRailOpen={true}
      complexity={22}
      lineWeight={6}
      balance={0.5}
      paletteKey={paletteKey}
      palette={PALETTES.classic}
      customColors={CUSTOM_DEFAULTS}
      animationMode="still"
      onComplexityChange={vi.fn()}
      onLineWeightChange={vi.fn()}
      onBalanceChange={vi.fn()}
      onPaletteKeyChange={spies.onPaletteKeyChange}
      onCustomColorChange={vi.fn()}
      onAnimationModeChange={spies.onAnimationModeChange}
      onCompose={vi.fn()}
      onDownload={vi.fn()}
    />,
  );
  return spies;
}

async function openTab(name: string): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name }));
}

// @FollowsBlueprint test-component-render
describe('StudioRail', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  it('reports the palette the reader picks, which is what repaints the page', async () => {
    const spies = renderRail();
    await openTab('Palette');
    await userEvent.click(screen.getByRole('button', { name: 'Nocturne' }));
    expect(spies.onPaletteKeyChange).toHaveBeenCalledWith('nocturne');
  });

  it('reports the animation mode the reader picks, which is what starts the cascade', async () => {
    const spies = renderRail();
    await openTab('Animation');
    await userEvent.click(screen.getByRole('button', { name: 'Cascade' }));
    expect(spies.onAnimationModeChange).toHaveBeenCalledWith('cascade');
  });

  it('names the studio in its one heading', () => {
    renderRail();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      i18next.t('mondrian.title'),
    );
  });

  it('marks the palette in use as pressed', async () => {
    renderRail();
    await openTab('Palette');
    expect(screen.getByRole('button', { name: 'Classique' })).toHaveProperty('ariaPressed', 'true');
  });

  it('names every slider so it can be reached by label', () => {
    renderRail();
    expect(screen.getByLabelText('Complexité')).toBeDefined();
    expect(screen.getByLabelText('Épaisseur du trait')).toBeDefined();
    expect(screen.getByLabelText('Équilibre des couleurs')).toBeDefined();
  });

  it('shows the controls of one tab at a time, so the panel never scrolls', async () => {
    renderRail();
    expect(screen.queryByRole('group', { name: 'Palette' })).toBeNull();
    expect(screen.queryByRole('group', { name: "Mode d'animation" })).toBeNull();
    await openTab('Palette');
    expect(screen.getByRole('group', { name: 'Palette' })).toBeDefined();
    expect(screen.queryByLabelText('Complexité')).toBeNull();
    await openTab('Animation');
    expect(screen.getByRole('group', { name: "Mode d'animation" })).toBeDefined();
    expect(screen.queryByRole('group', { name: 'Palette' })).toBeNull();
  });

  it('offers the five colours of the free palette', async () => {
    renderRail('custom');
    await openTab('Palette');
    expect(screen.getAllByLabelText(/^Modifier /)).toHaveLength(5);
  });

  it.each(['Composition', 'Palette', 'Animation'])(
    'keeps composing and downloading in reach from the tab %s',
    async (tab) => {
      renderRail();
      await openTab(tab);
      expect(screen.getByRole('button', { name: /^Composer/ })).toBeDefined();
      expect(screen.getByRole('button', { name: 'Télécharger' })).toBeDefined();
    },
  );
});
