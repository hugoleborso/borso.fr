import { globSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type {
  ScreenWalk,
  WalkedScreen,
  WalkedSheet,
  WalkStep,
} from '../../../../scripts/screens/screen-walk.types';

const PAGES = globSync('**/*.html', {
  cwd: fileURLToPath(new URL('../../site', import.meta.url)),
}).map((file) => `/${file.replace(/index\.html$/u, '')}`);
const TODAY = '2026-12-26T12:00:00.000Z';
const EDITION_YEARS = [2025, 2026] as const;
const MONTH_NAMES = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
] as const;
const COMPOSITIONS = [
  { seed: '00000001', palette: 'classic' },
  { seed: 'FFFFFFFF', palette: 'mono' },
  { seed: '8BADF00D', palette: 'primary' },
  { seed: '0C0FFEE0', palette: 'custom' },
] as const;
const OPEN_RAIL: WalkStep = { run: "document.querySelector('button[aria-expanded]').click()" };

const OPEN_MENU: WalkStep = { run: "document.querySelector('#burger').click()" };

const button = (name: string): string => `role=button[name="${name}"]`;
const sheet = (name: string, shows: string, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  shows,
  steps,
});
const page = (name: string, address: string, screen: Partial<WalkedScreen> = {}): WalkedScreen => ({
  name,
  address,
  data: ['usual'],
  conditions: ['plain'],
  ...screen,
});

const monthScreens = EDITION_YEARS.flatMap((year) =>
  MONTH_NAMES.map((month) =>
    page(`12 travaux, ${month} ${String(year)}`, '/12-travaux/', {
      steps: [button(String(year)), `role=button[name=/${month}/]`],
      shows: `h2:has-text("${month}.")`,
    }),
  ),
);

const compositionScreens = COMPOSITIONS.map(({ seed, palette }) =>
  page(`mondrian, ${palette}`, `/art/mondrian/?seed=${seed}&palette=${palette}`, {
    sheets: [
      sheet('settings', 'role=complementary', OPEN_RAIL),
      sheet(
        'palette',
        button('Libre'),
        OPEN_RAIL,
        'role=complementary >> role=button[name="Palette"]',
      ),
      sheet(
        'animation',
        button('Cascade'),
        OPEN_RAIL,
        'role=complementary >> role=button[name="Animation"]',
      ),
    ],
  }),
);

// @FollowsBlueprint test-screen-walk
export const screenWalk: ScreenWalk = {
  now: TODAY,
  has3dDecorOnly: true,
  screens: [
    page('home', '/', {
      sheets: [
        sheet('menu', button('Fermer le menu'), OPEN_MENU),
        sheet('date request', 'role=dialog', OPEN_MENU, {
          run: "document.querySelector('#date-request-trigger').click()",
        }),
      ],
    }),
    page('family, mom', '/family/mom.html'),
    page('family, sisters', '/family/les-filles.html'),
    ...compositionScreens,
    ...monthScreens,
    ...EDITION_YEARS.map((year) =>
      page(`12 travaux, year ${String(year)}`, '/12-travaux/', {
        steps: [button(String(year)), 'role=tab[name="L\'année"]'],
        shows: `h2:has-text("${String(year)}")`,
      }),
    ),
  ],
  routes: Object.fromEntries(PAGES.map((page) => [page, page])),
  leftOut: [],
  answers: {},
  wrongScreens: [],
  longestTexts: {},
};
