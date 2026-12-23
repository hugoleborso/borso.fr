import {
  findNamed,
  getNamed,
  isBefore,
  listNamed,
  makeFixtureMyGame,
  makeFixturePlayers,
  prepareStage,
  press,
} from '@site/lib/screen-stage.test-utils';
import { saveRegulars } from '@site/lib/roster.store';
import { describe, expect, it } from 'vitest';
import { HomeScreen } from './HomeScreen';

const stage = prepareStage();

describe('HomeScreen', () => {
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
});
