// @vitest-environment jsdom
import {
  findNamed,
  getNamed,
  listNamed,
  makeFixturePlayers,
  prepareStage,
  press,
} from '@site/lib/screen-stage.test-utils';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PirateSheet } from './PirateSheet';

const stage = prepareStage();

function showSheet(onChange = vi.fn(), name = 'Anne'): void {
  const [player] = makeFixturePlayers();
  if (player === undefined) throw new Error('the fixture seats nobody');
  stage.show(
    <PirateSheet
      player={{ ...player, name }}
      notice={null}
      onChange={onChange}
      onRemove={vi.fn()}
      onClaim={null}
      onClose={vi.fn()}
    />,
  );
}

function typeIn(label: HTMLElement, text: string): void {
  const field = label.querySelector('input');
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, text);
    field?.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('PirateSheet', () => {
  it('opens on the ten parts and keeps the colours out of reach behind their tab', async () => {
    showSheet();
    expect(listNamed('[role="tab"]')).toEqual(['Traits', 'Couleurs']);
    expect(getNamed('[role="tab"]', 'Traits').getAttribute('aria-selected')).toBe('true');
    expect(listNamed('[role="tabpanel"]:not([inert]) button')).toHaveLength(20);

    await press('Couleurs');

    expect(listNamed('[role="tabpanel"]:not([inert])')).toEqual(['Couleurs']);
    expect(listNamed('[role="tabpanel"]:not([inert]) [role="group"]')).toEqual([
      'Couleur',
      'Teint',
    ]);
  });

  it('keeps the name, the bin and the way out outside both tabs', () => {
    showSheet();
    const outside = [
      document.querySelector('dialog input'),
      getNamed('button', 'Retirer Anne'),
      getNamed('button', 'Terminé'),
    ];
    expect(outside.map((control) => control?.closest('[role="tabpanel"]') ?? null)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('gives the pirate the skin tone tapped under Couleurs', async () => {
    const onChange = vi.fn();
    showSheet(onChange);
    await press('Couleurs');
    const tone = getNamed('[role="group"]', 'Teint').querySelector('button[aria-pressed="false"]');
    if (tone === null) throw new Error('every tone is already chosen');
    await press(tone.getAttribute('aria-label') ?? '');
    const [player] = makeFixturePlayers();
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange.mock.lastCall?.[0].avatar.skin).not.toBe(player?.avatar.skin);
  });

  it('renames from the name on screen when the typing began, whatever it became meanwhile', async () => {
    const onChange = vi.fn();
    showSheet(onChange);
    typeIn(getNamed('dialog label', 'Nom'), 'Zoé');
    showSheet(onChange, 'Anna');
    await press('Terminé');

    expect(onChange).toHaveBeenCalledOnce();
    const [next, seen] = onChange.mock.lastCall ?? [];
    expect([next.name, seen.name]).toEqual(['Zoé', 'Anne']);
  });

  it('draws the name of a part between its two arrows, and an arrow changes the part', async () => {
    const onChange = vi.fn();
    showSheet(onChange);
    const hat = getNamed('[role="group"]', 'Chapeau');
    expect([...hat.children].map((child) => child.textContent)).toEqual(['‹', 'Chapeau', '›']);

    await press('Chapeau : suivant');

    expect(onChange).toHaveBeenCalledOnce();
    expect(findNamed('button', 'Chapeau : précédent')).not.toBeNull();
  });
});
