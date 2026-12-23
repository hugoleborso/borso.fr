import { BOT_LEVELS } from '@domain/game-settings.types';
import { describe, expect, it } from 'vitest';
import englishCommon from './en/common.json';
import englishGame from './en/game.json';
import englishHome from './en/home.json';
import englishLobby from './en/lobby.json';
import frenchAccount from './fr/account.json';
import frenchCommon from './fr/common.json';
import frenchGame from './fr/game.json';
import frenchHome from './fr/home.json';
import frenchLobby from './fr/lobby.json';

const catalogueByPath = import.meta.glob<unknown>('./*/*.json', {
  eager: true,
  import: 'default',
});

const PUBLISHED_TITLES = [
  'catan',
  'catane',
  'seafarers',
  'marins',
  'cities & knights',
  'cities and knights',
  'villes et chevaliers',
  'explorers',
  'pirates & explorers',
  'traders & barbarians',
  'marchands et barbares',
  'helpers',
];

function listTexts(value: unknown): readonly string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(listTexts);
}

// @FollowsBlueprint test-pure-unit
describe('the names the catalogues show', () => {
  it('name the four bot levels as the spec does, in one place per locale', () => {
    expect(BOT_LEVELS.map((level) => frenchGame.bot.level[level])).toStrictEqual([
      'Débutant',
      'Amateur',
      'Confirmé',
      'Expert',
    ]);
    expect(BOT_LEVELS.map((level) => englishGame.bot.level[level])).toStrictEqual([
      'Beginner',
      'Amateur',
      'Seasoned',
      'Expert',
    ]);
  });

  it('name the three bot styles as the seats artboard does, the trader first, in its lowercase', () => {
    expect(frenchLobby.style).toStrictEqual({
      merchant: 'commerçant',
      builder: 'bâtisseur',
      cautious: 'prudent',
    });
    expect(englishLobby.style).toStrictEqual({
      merchant: 'merchant',
      builder: 'builder',
      cautious: 'cautious',
    });
  });

  it('write the turn chip of the home card in lowercase, as artboard A-accueil does', () => {
    expect(frenchHome.yourTurn).toBe('à toi');
    expect(englishHome.yourTurn).toBe('your turn');
  });

  it('address the player as tu on the account screen, as the rest of the app does', () => {
    const formal = listTexts(frenchAccount).filter((text) =>
      /\b(?:vous|votre|vos)\b|\p{L}ez\b/iu.test(text),
    );
    expect(formal).toStrictEqual([]);
  });

  it('name the two expansions with the plain labels the spec decided', () => {
    expect(frenchLobby.expansion).toStrictEqual({
      sea: 'Extension maritime',
      cities: 'Extension villes',
    });
    expect(englishLobby.expansion).toStrictEqual({
      sea: 'Sea expansion',
      cities: 'Cities expansion',
    });
  });

  it('hold no text over 80 characters, except the rules, which open in their own viewer', () => {
    const texts = Object.values(catalogueByPath).flatMap(listTexts);
    const rules = new Set(
      [frenchCommon, englishCommon].flatMap(({ settings }) => listTexts(settings.rules)),
    );
    expect(texts.length).toBeGreaterThan(rules.size);
    expect(
      texts.filter((text) => text.replaceAll(/\{\{\w+\}\}/g, '00').length > 80 && !rules.has(text)),
    ).toStrictEqual([]);
  });

  it('use the curved apostrophe everywhere in French, as « Aujourd’hui » does', () => {
    const frenchTexts = Object.entries(catalogueByPath)
      .filter(([path]) => path.startsWith('./fr/'))
      .flatMap(([, catalogue]) => listTexts(catalogue));
    expect(frenchTexts.length).toBeGreaterThan(0);
    expect(frenchTexts.filter((text) => text.includes("'"))).toStrictEqual([]);
    expect(frenchLobby.join.invitedBy).toBe('{{name}} t’invite');
  });

  it('label the create screen as artboard A-creer-regles does', () => {
    expect(frenchLobby.rules.points).toBe('Points');
    expect(frenchLobby.rules.rushClock).toBe('Horloge du rush');
    expect(englishLobby.rules.points).toBe('Points');
    expect(englishLobby.rules.rushClock).toBe('Rush clock');
  });

  it('address the player as tu in every French catalogue, the home tagline included', () => {
    const frenchTexts = Object.entries(catalogueByPath)
      .filter(([path]) => path.startsWith('./fr/'))
      .flatMap(([, catalogue]) => listTexts(catalogue));
    const formal = frenchTexts.filter((text) =>
      /\b(?:vous|votre|vos)\b|(?<!\p{L})(?!assez|chez)\p{L}+ez(?!\p{L})/iu.test(text),
    );
    expect(formal).toStrictEqual([]);
    expect(frenchCommon.app.tagline).toBe(
      'Colonise des îles entre amis, chacun sur son téléphone.',
    );
  });

  it('carry no title of the published game or of its expansions, in any locale', () => {
    const texts = Object.values(catalogueByPath).flatMap(listTexts);
    expect(texts.length).toBeGreaterThan(0);
    const found = texts.filter((text) =>
      PUBLISHED_TITLES.some((title) => text.toLowerCase().includes(title)),
    );
    expect(found).toStrictEqual([]);
  });
});
