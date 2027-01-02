// @vitest-environment jsdom
import {
  findNamed,
  getNamed,
  holdWrites,
  isBefore,
  listNamed,
  makeFixtureMyGame,
  makeFixturePlayers,
  prepareStage,
  press,
} from '@site/lib/screen-stage.test-utils';
import { suggestAvatar } from '@domain/pirate-avatar.core';
import { saveHasExpansion, saveRegulars } from '@site/lib/roster.store';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { HomeScreen } from './HomeScreen';

const stage = prepareStage();

function findNameField() {
  return document.querySelector<HTMLInputElement>('input[placeholder="Nom"]');
}

async function typeName(name: string): Promise<void> {
  await act(async () => {
    const field = findNameField();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, name);
    field?.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function confirmName(): Promise<void> {
  await act(async () => {
    findNameField()?.form?.requestSubmit();
  });
}

function readSwitch(): string | null {
  return getNamed('button', 'Extension').getAttribute('aria-pressed');
}

function seatRegulars(count: number): void {
  for (const { name } of makeLargeTable(count)) {
    act(() => {
      getNamed('button', `Ajouter ${name}`).click();
    });
  }
}

function makeLargeTable(count: number) {
  return Array.from({ length: count }, (_, seat) => ({
    name: `P${seat}`,
    icon: 'skull' as const,
    color: 'gold' as const,
    avatar: suggestAvatar(seat),
  }));
}

function readUnderWindow() {
  return {
    refusal: document.querySelector('[role="alert"]') !== null,
    nameField: document.querySelector('input[placeholder="Nom"]') !== null,
  };
}

function readTableGap(): string | null | undefined {
  return document.querySelector('[role="status"]')?.textContent;
}

describe('HomeScreen', () => {
  it('says how many players Jouer waits for, until they are seated', () => {
    saveRegulars(makeLargeTable(3));
    stage.show(<HomeScreen />);
    seatRegulars(2);
    expect(getNamed('button', 'Jouer').matches(':disabled')).toBe(true);
    expect(readTableGap()).toBe('3 joueurs minimum');

    act(() => {
      getNamed('button', 'Ajouter P2').click();
    });
    expect(getNamed('button', 'Jouer').matches(':disabled')).toBe(false);
    expect(readTableGap()).toBe('');
  });

  it('scrolls the players alone, and keeps the name field, Jouer and the code out of them', async () => {
    saveRegulars(makeFixturePlayers());
    stage.show(<HomeScreen />);
    await press('Ajouter un joueur');

    const players = getNamed('button', 'Ajouter Anne').closest('ul');
    const play = getNamed('button', 'Jouer');
    const nameField = document.querySelector('input[placeholder="Nom"]');
    const codeField = document.querySelector('input[placeholder="CODE"]');
    expect(players?.className).toContain('overflow-y-auto');
    expect(players?.querySelectorAll('li')).toHaveLength(9);
    expect([play, nameField, codeField].map((control) => players?.contains(control))).toEqual([
      false,
      false,
      false,
    ]);
    expect(nameField !== null && isBefore(nameField, play)).toBe(true);
  });

  it.each([0, 3, 8])(
    'frames %i known players and the add button in the window, and nothing else',
    async (count) => {
      saveRegulars(makeFixturePlayers().slice(0, count));
      stage.show(<HomeScreen />);
      await press('Ajouter un joueur');

      const ship = document.querySelector('.ship-window');
      expect(ship?.querySelectorAll('ul > li')).toHaveLength(count + 1);
      expect(ship?.contains(getNamed('button', 'Ajouter un joueur'))).toBe(true);
      expect(ship?.querySelectorAll('input, form')).toHaveLength(0);
      expect(ship?.contains(getNamed('button', 'Jouer'))).toBe(false);
      expect(ship?.contains(document.querySelector('h1'))).toBe(false);
    },
  );

  it('clips the players at the opening of the window, under a glass that lets taps through', () => {
    saveRegulars(makeFixturePlayers());
    stage.show(<HomeScreen />);

    const opening = getNamed('button', 'Ajouter Anne').closest('ul')?.parentElement;
    const glass = opening?.lastElementChild;
    expect(opening?.className).toContain('overflow-hidden');
    expect(glass?.className).toContain('ship-window-glass');
    expect(glass?.className).toContain('pointer-events-none');
  });

  it('gives the room under the window to the refusal or to the name field, never to both', async () => {
    saveRegulars(makeFixturePlayers());
    stage.show(<HomeScreen />);
    await press('Ajouter Anne');
    await press('Ajouter Bart');
    await press('Ajouter Cleo');
    await press('Ajouter un joueur');
    await typeName('Nouvelle');

    await press('Jouer');
    await vi.waitFor(() => {
      expect(readUnderWindow()).toEqual({ refusal: true, nameField: false });
    });

    await press('Ajouter un joueur');
    expect(readUnderWindow()).toEqual({ refusal: false, nameField: true });
    expect(findNameField()?.value).toBe('Nouvelle');

    await confirmName();
    await vi.waitFor(() => {
      expect(findNamed('button', 'Modifier Nouvelle')).not.toBeNull();
    });
    expect(readUnderWindow()).toEqual({ refusal: false, nameField: false });
  });

  it('opens the account games in a sheet, newest first, from a button beside the code field', async () => {
    stage.show(<HomeScreen />, {
      myGames: [
        makeFixtureMyGame('OLDE', '2026-12-01T10:00:00.000Z'),
        makeFixtureMyGame('NEWE', '2026-12-20T10:00:00.000Z'),
      ],
    });
    expect(findNamed('button', 'Ouvrir la partie NEWE')).toBeNull();
    const joinForm = document.querySelector('input[placeholder="CODE"]')?.closest('form');
    expect(joinForm?.contains(getNamed('button', 'Mes parties'))).toBe(true);
    expect([...(joinForm?.querySelectorAll('button') ?? [])]).toHaveLength(2);

    await press('Mes parties');

    expect(listNamed('dialog[open] li button')).toEqual([
      'Ouvrir la partie NEWE',
      'Ouvrir la partie OLDE',
    ]);
  });

  it('draws no games button for an account without a game', () => {
    stage.show(<HomeScreen />, { myGames: [] });
    expect(findNamed('button', 'Mes parties')).toBeNull();
  });

  it('draws the key and no games button for a signed-out player', () => {
    stage.show(<HomeScreen />);
    expect(findNamed('button', 'Mes parties')).toBeNull();
    expect(findNamed('button', 'Compte')).not.toBeNull();
  });

  it('focuses the player just named, so the list scrolls to them', async () => {
    saveRegulars(makeFixturePlayers().slice(1));
    stage.show(<HomeScreen />);
    await press('Ajouter un joueur');
    await typeName('Nouvelle');
    await confirmName();

    await vi.waitFor(() => {
      expect(document.activeElement).toBe(getNamed('button', 'Modifier Nouvelle'));
    });
  });
});

describe('HomeScreen, the expansion switch', () => {
  it('is off on a new phone and keeps the last tap with no game created', async () => {
    stage.show(<HomeScreen key="first visit" />);
    expect(readSwitch()).toBe('false');

    await press('Extension');
    expect(readSwitch()).toBe('true');

    stage.show(<HomeScreen key="second visit" />);
    expect(readSwitch()).toBe('true');

    await press('Extension');
    stage.show(<HomeScreen key="third visit" />);
    expect(readSwitch()).toBe('false');
  });

  it.each([false, true])('creates the game with the choice shown, %s', async (hasExpansion) => {
    saveHasExpansion(hasExpansion);
    saveRegulars(makeLargeTable(3));
    const network = holdWrites();
    stage.show(<HomeScreen />);
    seatRegulars(3);

    await press('Jouer');

    expect(network.writes).toHaveLength(1);
    expect(network.writes[0]?.body).toMatchObject({ hasExpansion });
  });

  it('keeps every player seated over the base deck, and stops Jouer and the naming', async () => {
    saveHasExpansion(true);
    saveRegulars(makeLargeTable(71));
    stage.show(<HomeScreen />);
    seatRegulars(71);
    await press('Ajouter un joueur');
    expect(getNamed('button', 'Jouer').matches(':disabled')).toBe(false);
    expect(readTableGap()).toBe('');

    await press('Extension');

    expect(listNamed('ul button').filter((name) => name.startsWith('Modifier '))).toHaveLength(71);
    expect(getNamed('button', 'Jouer').matches(':disabled')).toBe(true);
    expect(readTableGap()).toBe('70 joueurs maximum');
    expect(findNamed('button', 'Ajouter un joueur')).toBeNull();
    expect(findNameField()).toBeNull();
  });
});
