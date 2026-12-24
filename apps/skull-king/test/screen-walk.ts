import type { ScreenWalk } from '@borso/shared/interface/screen-walk';
import { PLAYER_NAME_MAX_LENGTH } from '../domain/player-mark.core';
import { MAXIMUM_PLAYERS } from '../domain/round.core';

const ROUTE = '*';
const MY_ACCOUNT = '[aria-label="Compte"]';

const MY_PIRATE = [
  '[aria-label="Ajouter un joueur"]',
  { field: '[placeholder="Nom"]', text: 'Maximilien-Alexa' },
  '[aria-label="Ajouter"]',
  '[aria-label="Modifier Maximilien-Alexa"]',
] as const;
const FULL_TABLE = Array.from({ length: MAXIMUM_PLAYERS }, (_, seat) => [
  '[aria-label="Ajouter un joueur"]',
  { field: '[placeholder="Nom"]', text: `Bartholomew ${String(seat)}` },
  '[aria-label="Ajouter"]',
]).flat();

/**
 * @Blueprint test-screen-walk
 * @BlueprintName Screen Walk
 * @BlueprintUsage Use for the one file, `test/screen-walk.ts`, that names every screen and sheet of an application for the shared walk.
 * @BlueprintDescription Lists each declared route with the clicks that open its tabs and its sheets, or leaves it out with a reason, and the walk fails on a route neither list names. Identifiers are read from the links of a page, so the seed may change them. `wrongScreens` holds what shows that a visit landed on the sign-in or an error, and `longTexts` the length each named text is stretched to, the limit of its own field when that is under the 60 or 500 characters of the invariant.
 */
export const screenWalk: ScreenWalk = {
  signIn: {
    path: '/',
    steps: [
      MY_ACCOUNT,
      'dialog [aria-label="Créer un compte"]',
      { field: 'dialog input', text: 'Bartholomew Robe' },
      '[aria-label="Créer le compte avec une clé d’accès"]',
      { address: '/?game=PORT' },
      '[aria-label="Cette place, c’est moi"]',
    ],
  },
  screens: [
    {
      route: ROUTE,
      name: 'home',
      address: '/',
      shows: 'text=Jouer',
      sheets: [
        { name: 'account', steps: [MY_ACCOUNT] },
        { name: 'my games', steps: ['[aria-label="Mes parties"]'] },
      ],
    },
    {
      route: ROUTE,
      name: 'home of a visitor',
      address: '/',
      isSignedOut: true,
      shows: 'text=Jouer',
      sheets: [
        { name: 'account', steps: [MY_ACCOUNT] },
        { name: 'new account', steps: [MY_ACCOUNT, 'dialog [aria-label="Créer un compte"]'] },
        { name: 'my pirate', steps: MY_PIRATE },
        { name: 'my pirate, colours', steps: [...MY_PIRATE, 'dialog [role=tab] >> text=Couleurs'] },
      ],
    },
    {
      route: ROUTE,
      name: 'home with a full table',
      address: '/',
      isSignedOut: true,
      steps: FULL_TABLE,
      shows: 'text=Jouer',
    },
    {
      route: ROUTE,
      name: 'invitation',
      address: '/?game=KRAB&view=invite',
      shows: '[aria-label="Code de la partie KRAB"]',
      sheets: [{ name: 'pirate', steps: ['ul button'] }],
    },
    {
      route: ROUTE,
      name: 'bidding',
      address: '/?game=BRIG',
      shows: '[aria-label^="Annonce de"]',
    },
    {
      route: ROUTE,
      name: 'scoring',
      address: '/?game=KRAB',
      shows: '[aria-label="Revenir aux annonces"]',
    },
    {
      route: ROUTE,
      name: 'ranking during a game',
      address: '/?game=KRAB&view=scores',
      shows: 'role=tabpanel[name="Classement"]',
    },
    {
      route: ROUTE,
      name: 'ranking of a finished game',
      address: '/?game=PORT',
      shows: 'text=Rejouer',
    },
    {
      route: ROUTE,
      name: 'rounds',
      address: '/?game=PORT',
      steps: ['role=tab[name=/Manches/]'],
      shows: 'role=region[name="Détail par manche"]',
      sheets: [{ name: 'correction', steps: ['[data-score-cell]'] }],
    },
  ],
  leftOut: [],
  wrongScreens: ['[role=alert]', 'text=Chargement…'],
  longTexts: { name: PLAYER_NAME_MAX_LENGTH },
};
