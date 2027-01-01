import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  NEW_VERSION_EVENT,
  OFFER_ATTRIBUTE,
} from '../../packages/shared/http/browser/reload-offer.core';
import { planVisits } from './screen-walk.core';
import { refuse, type ScreenWalk } from './screen-walk.types';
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

async function walkPage(body: string, walk: Partial<ScreenWalk> = {}, visitLimitMs = 60_000) {
  writeFileSync(join(folder, 'index.html'), `<!doctype html><meta charset="utf-8">${body}`);
  const whole: ScreenWalk = {
    ...WALK,
    screens: [{ name: 'home', address: '/', data: ['usual'] }],
    ...walk,
  };
  rmSync(shots, { recursive: true, force: true });
  mkdirSync(shots);
  const walked = await walkScreens({
    folder,
    walk: whole,
    visits: planVisits(whole),
    shots,
    loadingTexts: ['Chargement…', "On s'accorde…"],
    visitLimitMs,
  });
  const faults = walked.found.map(({ kind, measure }) => `${kind}: ${measure}`);
  return { ...walked, faults: [...new Set(faults)], pictures: readdirSync(shots) };
}

const drawSignedIn = (session: string) =>
  `<div id="root">Privacy</div><script>
    const isMember = localStorage.getItem('session') === '1';
    if (location.pathname === '/app') setTimeout(() => localStorage.setItem('session', '1'), 1000);
    const client = { getQueryData: ([name]) => name === 'session' && ${session} };
    const current = { child: { child: null, sibling: { memoizedProps: { client } } } };
    document.querySelector('#root').__reactContainer$walk = { stateNode: { current } };
    if (location.pathname === '/app' || isMember) setInterval(() => fetch('/api/songs'), 5000);
  </script>`;

// @FollowsBlueprint test-artifact-audit
describe('walkScreens', () => {
  beforeAll(() => mkdirSync(folder));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('finds nothing on a screen that opens and fits, at the date of the walk', async () => {
    const { faults, measured, pictures } = await walkPage(
      '<h1 style="font-size:16px"></h1><script>document.querySelector("h1").textContent = new Date().toISOString().slice(0, 16) + " " + new Date(Date.now()).toISOString().slice(0, 16)</script>',
      {
        screens: [
          {
            name: 'home',
            address: '/',
            data: ['usual'],
            shows: 'text=2026-10-15T10:00 2026-10-15T10:00',
          },
        ],
      },
    );
    expect(faults).toEqual([]);
    expect(measured).toHaveLength(12);
    expect(pictures).toEqual([]);
  });

  it('lets time pass on the page, for a drawing that waits on the clock', async () => {
    const { faults } = await walkPage(
      '<h1 style="font-size:16px"></h1><script>const start = Date.now(); const wait = () => Date.now() - start < 5 ? setTimeout(wait, 1) : document.querySelector("h1").append("drawn"); wait()</script>',
      { screens: [{ name: 'home', address: '/', data: ['usual'], shows: 'text=drawn' }] },
    );
    expect(faults).toEqual([]);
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
    [
      'a font of another site',
      '<link rel="stylesheet" href="https://fonts.example.com/css2?family=Inter">',
      'loads its stylesheet from fonts.example.com, which the walk blocks',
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
    const lost = await walkPage('<p>Home</p>', { screens: [{ ...screen, steps: ['#menu'] }] });
    expect(lost.faults).toEqual(["did not open: finds no locator('#menu').first()"]);
  });

  it.each([
    [{ press: '#late' }],
    [{ select: '#late', option: 'b' }],
    [{ on: '#late', run: "document.querySelector('#late').click()" }],
  ])('waits for the element of %j', async (step) => {
    const late = '<select id=late onclick=done() onchange=done()><option>a<option>b</select>';
    const { faults } = await walkPage(
      `<p>Home</p><script>const done = () => document.body.append('Done'); setTimeout(() => document.body.insertAdjacentHTML('beforeend', '${late}'), 900)</script>`,
      {
        screens: [
          { name: 'home', address: '/', data: ['usual'], steps: [step], shows: 'text=Done' },
        ],
      },
    );
    expect(faults).toEqual([]);
  });

  it.each([
    ['', 'shows nothing'],
    ['<p>Chargement…</p>', 'still loads'],
    ["<p>On s'accorde…</p>", 'still loads'],
    ['<p>Songs</p><i role="status" aria-label="Chargement…">o</i>', 'still loads'],
    ['<p aria-busy="true">Songs</p>', 'still loads'],
  ])('says that %s did not open', async (body, fault) => {
    expect((await walkPage(body)).faults).toEqual([`did not open: ${fault}`]);
  });

  it.each([
    [500, ['did not open: asks GET /api/songs, which fails with 500']],
    [404, []],
  ])('names a read refused with %i, unless the screen is walked for it', async (status, faults) => {
    const body = '<h1>Home</h1><script>fetch("/api/songs")</script>';
    const answers = { 'GET /api/songs': () => refuse(status) };
    const home = { name: 'home', address: '/', data: ['usual'] } as const;
    expect((await walkPage(body, { screens: [home], answers })).faults).toEqual(faults);
    const failed = { screens: [{ ...home, isFailed: true }], answers };
    expect((await walkPage(body, failed)).faults).toEqual([]);
  });

  it('names a failure the site shows once it has retried', async () => {
    const body =
      '<h1>Home</h1><script>fetch("/api/songs"); setTimeout(() => { document.body.insertAdjacentHTML("beforeend", "<p id=not-found>Nothing here</p>"); }, 1200)</script>';
    const answers = { 'GET /api/songs': () => refuse(404) };
    expect((await walkPage(body, { answers })).faults).toEqual(['did not open: shows #not-found']);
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

  it.each([
    [true, 'without 3D'],
    [false, 'with 3D'],
  ])('opens a site whose 3D is decor only, %s, %s', async (has3dDecorOnly, drawn) => {
    const body =
      '<p></p><script>document.querySelector("p").textContent = document.createElement("canvas").getContext("webgl") ? "with 3D" : "without 3D"</script>';
    const screen = { name: 'home', address: '/', data: ['usual'], shows: `text=${drawn}` } as const;
    expect((await walkPage(body, { screens: [screen], has3dDecorOnly })).faults).toEqual([]);
  });

  it('measures a page on the frames the browser draws, not on those of the moved clock', async () => {
    const { faults } = await walkPage(
      '<p></p><script>document.querySelector("p").textContent = /native code/.test(Function.prototype.toString.call(requestAnimationFrame)) ? "real" : "simulated"</script>',
      { screens: [{ name: 'home', address: '/', data: ['usual'], shows: 'text=real' }] },
    );
    expect(faults).toEqual([]);
  });

  it('measures a page that draws no frame', async () => {
    const still =
      '<p>Home</p><ul style="height:100px;overflow-y:auto"><li>One</li><li style="height:300px">Two</li></ul><script>window.requestAnimationFrame = () => 0</script>';
    const { faults, measured } = await walkPage(still);
    expect(faults).toEqual([]);
    expect(measured).toHaveLength(12);
  });

  it('names a page that stops answering, and ends', async () => {
    const stuck = '<p>Home</p><script>setTimeout(() => { for (;;); }, 50)</script>';
    const { faults } = await walkPage(stuck, {}, 3000);
    expect(faults).toEqual(['did not open: freezes, crashes or reloads on its own']);
  });

  it.each([
    ['freezes', 'for (;;);'],
    ['reloads in a loop', "setInterval(() => location.replace('/?go'), 20)"],
    ['crashes', 'const a = Array(3e7).fill(0); a.length = 13e7; for (;;) a.push(1)'],
  ])('names a page that %s under a step, and goes on to the next screen', async (_case, script) => {
    const body = `<button onclick="${script}">Go</button><script>if (location.search === "?go") setTimeout(() => location.reload(), 20)</script>`;
    const screen = { address: '/', data: ['usual'] } as const;
    const { found, measured } = await walkPage(body, {
      screens: [
        { ...screen, name: 'stuck', steps: ['text=Go'] },
        { ...screen, name: 'home' },
      ],
    });
    expect([...new Set(found.map(({ screen: name, measure }) => `${name}: ${measure}`))]).toEqual([
      'stuck: freezes, crashes or reloads on its own',
    ]);
    expect(measured).toHaveLength(12);
  });

  it('asks the answers again once the banner is up', async () => {
    const { faults, bannersSeen } = await walkPage('<p id="banner">Install</p>', {
      banner: { steps: [{ run: 'void fetch("/api/late")' }], shows: '#banner' },
    });
    expect(faults).toEqual(['did not open: asks GET /api/late, which has no answer']);
    expect([...bannersSeen]).toEqual(['home']);
  });

  it('measures each screen under the offer of a new version, once its field is left', async () => {
    const offer = `<input autofocus aria-label="Name" style="width:90%;height:44px"><script>addEventListener('${NEW_VERSION_EVENT}', () => {
      if (document.activeElement !== document.body) return;
      const button = document.createElement('button');
      button.toggleAttribute('${OFFER_ATTRIBUTE}');
      button.textContent = 'Load';
      button.style.cssText = 'position:fixed;inset:0 0 auto;height:80px;background:black';
      document.body.append(button);
    })</script>`;
    const { found, offersSeen } = await walkPage(offer);
    expect([...offersSeen]).toEqual(['home']);
    expect([...new Set(found.map(({ kind, condition }) => `${kind}, ${condition}`))]).toEqual([
      'covered, new version',
    ]);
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

  it.each([
    ["new WebSocket('wss://live.example/?ticket=1')", 'wss://live.example/'],
    [
      "const { WebSocket: Socket } = globalThis; new Socket('wss://live.example/')",
      'wss://live.example/',
    ],
    [
      "dispatchEvent(new CustomEvent('live-connection-opened', { detail: ['auth', 'me'] }))",
      'updating ["auth","me"]',
    ],
  ])('refuses %s on a screen not marked isLive, and only there', async (script, element) => {
    const body = `<p>Privacy</p><script>${script}</script>`;
    const refused = await walkPage(body);
    expect(refused.faults).toEqual([expect.stringMatching(/^keeps an exchange: /u)]);
    expect(refused.found[0]?.element).toBe(element);
    const race = { name: 'race', address: '/', data: ['usual'], isLive: true } as const;
    expect((await walkPage(body, { screens: [race] })).faults).toEqual([]);
  });

  it('refuses an event stream too', async () => {
    const { faults } = await walkPage(
      '<p>Privacy</p><script>new EventSource("/api/live")</script>',
      { answers: { 'GET /api/live': () => ({}) } },
    );
    expect(faults).toEqual([expect.stringMatching(/^keeps an exchange: /u)]);
  });

  it.each([
    ['repeats', 'setInterval(() => fetch("/api/songs"), 5000)'],
    ['repeats every hour', 'setInterval(() => fetch("/api/songs"), 3600000)'],
    [
      'asks again as soon as it is answered',
      'const hold = async () => { await (await fetch("/api/songs")).text(); await hold(); }; void hold()',
    ],
    [
      'repeats while someone was there less than 9 minutes ago',
      'const start = Date.now(); setInterval(() => { if (Date.now() - start < 540000) void fetch("/api/songs"); }, 5000)',
    ],
  ])('refuses a read the page %s while nobody touches it', async (_case, script) => {
    const body = `<p>Privacy</p><script>${script}</script>`;
    const answers = { 'GET /api/songs': () => ({}) };
    const home = { name: 'home', address: '/', data: ['usual'], conditions: [] } as const;
    const refused = await walkPage(body, { screens: [home], answers });
    expect(refused.faults).toEqual([expect.stringMatching(/^keeps an exchange: /u)]);
    expect(refused.found[0]?.element).toBe('GET /api/songs');
    const race = { screens: [{ ...home, isLive: true }], answers };
    expect((await walkPage(body, race)).faults).toEqual([]);
    const failed = { screens: [{ ...home, isFailed: true }], answers };
    expect((await walkPage(body, failed)).faults).toEqual([]);
  });

  it('accepts the reads a page asks once, when it opens, later, and when the network returns', async () => {
    const { faults } = await walkPage(
      '<p>Privacy</p><script>fetch("/api/songs"); setTimeout(() => fetch("/api/songs"), 60000); addEventListener("online", () => fetch("/api/songs"))</script>',
      { answers: { 'GET /api/songs': () => ({}) } },
    );
    expect(faults).toEqual([]);
  });

  describe('a public page opened by a member', () => {
    const byMember: Partial<ScreenWalk> = {
      answers: { 'GET /api/songs': () => ({}) },
      member: { opensFirst: '/app', query: ['session'], isSignedIn: (read) => read === true },
      screens: [
        {
          name: 'home',
          address: '/',
          data: ['usual'],
          isOpenedByMember: true,
          conditions: [],
        },
      ],
    };

    it('keeps what his application saved, so a read asked for him alone is refused', async () => {
      const { found } = await walkPage(drawSignedIn('isMember'), byMember);
      expect([...new Set(found.map(({ kind, element }) => `${kind}: ${element}`))]).toEqual([
        'keeps an exchange: GET /api/songs',
      ]);
    });

    it.each([
      ['a page that reads the member signed out', drawSignedIn('false')],
      ['a page without a query client', '<p>Privacy</p>'],
    ])('refuses %s', async (_case, body) => {
      const { faults } = await walkPage(body, byMember);
      expect(faults).toContain('did not open: reads no signed-in member in ["session"]');
    });
  });

  it('names a screen marked isLive that keeps no exchange', async () => {
    const race = { name: 'race', address: '/', data: ['usual'], isLive: true } as const;
    expect((await walkPage('<p>Race</p>', { screens: [race] })).faults).toEqual([
      expect.stringMatching(/^keeps no exchange: /u),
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
