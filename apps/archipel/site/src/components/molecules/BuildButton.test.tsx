// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import type { ComponentProps } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BuildButton } from './BuildButton';

type BuildButtonProps = ComponentProps<typeof BuildButton>;

function renderButton(change: Partial<BuildButtonProps> = {}): HTMLElement {
  render(
    <BuildButton
      shape="worded"
      chosen={null}
      colour="red"
      isOpen={false}
      onPress={vi.fn()}
      {...change}
    />,
  );
  return screen.getByRole('button');
}

// @FollowsBlueprint test-component-render
describe('BuildButton', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  afterEach(cleanup);

  it('writes « Construire » and says whether the pieces are open', () => {
    const onPress = vi.fn();
    const button = renderButton({ onPress });
    expect([button.textContent, button.ariaLabel, button.ariaExpanded]).toEqual([
      'Construire',
      'Construire',
      'false',
    ]);
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledOnce();
    cleanup();
    expect(renderButton({ isOpen: true }).ariaExpanded).toBe('true');
  });

  it('names and draws the chosen piece, in the colour of the seat', () => {
    const button = renderButton({ chosen: 'road' });
    expect([button.textContent, button.ariaLabel]).toEqual(['Route', 'Construire, Route']);
    expect(button.querySelector('[data-figure-colour=red]')).not.toBeNull();
  });

  it('keeps its name for a screen reader once it is round', () => {
    const button = renderButton({ shape: 'round', chosen: 'city' });
    expect(button.querySelector('.sr-only')?.textContent).toBe('Ville');
  });
});
