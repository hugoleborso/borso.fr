import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planVisits } from './screen-walk.core';
import type { ScreenWalk } from './screen-walk.types';
import { walkScreens } from './walk-screens';

const root = mkdtempSync(join(tmpdir(), 'walk-screens-'));
const folder = join(root, 'dist');
const shots = join(root, 'shots');
const WALK: ScreenWalk = {
  now: '2026-10-15T10:00:00.000Z',
  screens: [],
  leftOut: [],
  answers: {},
  longestTexts: {},
  wrongScreens: ['#not-found'],
};

async function walkPage(body: string, walk: Partial<ScreenWalk> = {}) {
  writeFileSync(join(folder, 'index.html'), `<!doctype html><meta charset="utf-8">${body}`);
  const whole: ScreenWalk = {
    ...WALK,
    screens: [{ name: 'home', address: '/', data: ['usual'] }],
    ...walk,
  };
  rmSync(shots, { recursive: true, force: true });
  mkdirSync(shots);
  const walked = await walkScreens({ folder, walk: whole, visits: planVisits(whole), shots });
  const faults = walked.found.map(({ kind, measure }) => `${kind}: ${measure}`);
  return { ...walked, faults: [...new Set(faults)], pictures: readdirSync(shots) };
}

// @FollowsBlueprint test-artifact-audit
describe('walkScreens', () => {
  beforeAll(() => mkdirSync(folder));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('finds nothing on a screen that opens and fits, at the date of the walk', async () => {
    const { faults, measured, pictures } = await walkPage(
      '<h1 style="font-size:16px"></h1><script>document.querySelector("h1").textContent = new Date().toISOString() + " " + Date.now()</script>',
      {
        screens: [
          {
            name: 'home',
            address: '/',
            data: ['usual'],
            shows: 'text=2026-10-15T10:00:00.000Z 1792058400000',
          },
        ],
      },
    );
    expect(faults).toEqual([]);
    expect(measured).toHaveLength(12);
    expect(pictures).toEqual([]);
  });

  it.each([
    ['a script that throws', '<script>throw new Error("boom")</script>', 'throws boom'],
    [
      'a timer that throws',
      '<script>setTimeout(() => { throw new Error("boom"); }, 5)</script>',
      'throws boom',
    ],
    [
      'a request nobody answers',
      '<script>fetch("/api/songs")</script>',
      'asks GET /api/songs, which has no answer',
    ],
    [
      'another address',
      '<script>history.replaceState(null, "", "/login")</script>',
      'opened /login instead of /',
    ],
    ['the screen of a failure', '<p id="not-found">Nothing here</p>', 'shows #not-found'],
  ])('says a screen did not open for %s, and shoots it', async (_case, body, fault) => {
    const { faults, pictures } = await walkPage(`<h1>Home</h1>${body}`);
    expect(faults).toEqual([`did not open: ${fault}`]);
    expect(pictures.toSorted()).toEqual([
      'home-usual-did-not-open-1280x720.png',
      'home-usual-did-not-open-375x553.png',
    ]);
  });

  it('says so when a screen never shows what it must, or a step finds nothing', async () => {
    const screen = { name: 'home', address: '/', data: ['usual'] } as const;
    const hidden = await walkPage('<p>Home</p>', { screens: [{ ...screen, shows: 'h1' }] });
    expect(hidden.faults).toEqual(['did not open: does not show h1']);
  });

  it.each([
    ['', 'shows nothing'],
    ['<p>Chargement…</p>', 'still loads'],
    ['<p aria-busy="true">Songs</p>', 'still loads'],
  ])('says that %s did not open', async (body, fault) => {
    expect((await walkPage(body)).faults).toEqual([`did not open: ${fault}`]);
  });

  it('accepts the failure of a screen walked for it', async () => {
    const failed = { name: 'home', address: '/', data: ['usual'], isFailed: true } as const;
    const body = '<p id="not-found">Nothing here</p>';
    expect((await walkPage(body, { screens: [failed] })).faults).toEqual([]);
  });

  it('waits for a screen that loads, and accepts one walked for its loading', async () => {
    const late =
      '<p>Chargement…</p><script>setTimeout(() => { document.querySelector("p").textContent = "Songs"; }, 900)</script>';
    expect((await walkPage(late)).faults).toEqual([]);
    const loading = { name: 'loading', address: '/', isLoading: true } as const;
    expect((await walkPage('<p>Chargement…</p>', { screens: [loading] })).faults).toEqual([]);
  });

  it('asks the answers again once the banner is up', async () => {
    const { faults, bannersSeen } = await walkPage('<p id="banner">Install</p>', {
      banner: { steps: [{ run: 'void fetch("/api/late")' }], shows: '#banner' },
    });
    expect(faults).toEqual(['did not open: asks GET /api/late, which has no answer']);
    expect([...bannersSeen]).toEqual(['home']);
  });

  it('names the screen whose answer throws, and goes on', async () => {
    const { faults } = await walkPage('<h1>Home</h1><script>fetch("/api/songs")</script>', {
      answers: {
        'GET /api/songs': () => {
          throw new Error('no fixture');
        },
      },
    });
    expect(faults).toEqual([
      'did not open: asks GET /api/songs (its answer throws Error: no fixture), which has no answer',
    ]);
  });

  it('shoots each defect, on its size, data and condition', async () => {
    const { faults, pictures } = await walkPage(
      '<p style="white-space:nowrap;position:absolute;left:360px;margin:0">Long name</p>',
      {
        screens: [{ name: 'home', address: '/', data: ['usual'], conditions: ['plain'] }],
      },
    );
    expect(faults[0]).toMatch(/px past a|scrolls sideways/u);
    expect(pictures).toContain('home-usual-plain-375x553.png');
    expect(pictures).not.toContain('home-usual-plain-1280x720.png');
  });
});
