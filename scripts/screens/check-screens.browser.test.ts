import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = mkdtempSync(join(tmpdir(), 'check-screens-'));
const app = join(root, 'apps', 'demo');

function check(...options: readonly string[]) {
  const { status, stdout, stderr } = spawnSync(
    resolve('node_modules/.bin/tsx'),
    [resolve('scripts/screens/check-screens.ts'), 'demo', '--skip-build', ...options],
    { cwd: root, encoding: 'utf8' },
  );
  return { status, stdout, stderr };
}

function writeWalk(bannerShows: string): void {
  const walk = {
    now: '2026-10-15T10:00:00.000Z',
    screens: [{ name: 'home', address: '/', data: ['usual'] }],
    routes: { home: 'home' },
    leftOut: [],
    answers: {},
    banner: { steps: [], shows: bannerShows },
    longestTexts: {},
    wrongScreens: [],
  };
  writeFileSync(
    join(app, 'test/screens/screen-walk.ts'),
    `export const screenWalk = ${JSON.stringify(walk)};`,
  );
}

// @FollowsBlueprint test-artifact-audit
describe('check-screens', () => {
  beforeAll(() => {
    for (const folder of ['dist', 'test/screens', 'site/src/i18n'])
      mkdirSync(join(app, folder), { recursive: true });
    writeFileSync(join(app, 'site/src/i18n/fr.json'), '{"loading":"Un instant…"}');
    writeFileSync(join(app, 'dist/index.html'), '<!doctype html><p id="banner">Home</p>');
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('ends well on an application whose screens fit', () => {
    writeWalk('#banner');
    const { status, stdout } = check();
    expect(stdout).toContain('demo: no defect on 1 screen, 18 measures');
    expect(status).toBe(0);
  });

  it('fails when the pattern matches no screen', () => {
    writeWalk('#banner');
    expect(check('--only', 'zzz')).toEqual({
      status: 1,
      stdout: '',
      stderr: 'no screen of demo matches zzz\n',
    });
  });

  it('fails when no screen shows the banner of the walk', () => {
    writeWalk('#never');
    const { status, stdout } = check();
    expect(stdout).toContain('the banner of the walk shows on no screen');
    expect(status).toBe(1);
  });

  it('fails when no screen shows the offer of the new version the site makes', () => {
    writeWalk('#banner');
    const client = join(app, 'site/src/api.client.ts');
    writeFileSync(client, 'const tellNewVersion = offerReload(() => "Load");');
    const { status, stdout } = check();
    rmSync(client);
    expect(stdout).toContain('the offer of the new version shows on no screen');
    expect(status).toBe(1);
  });

  it('takes the loading texts from the French locale of the application', () => {
    writeWalk('#banner');
    writeFileSync(
      join(app, 'dist/index.html'),
      '<!doctype html><meta charset="utf-8"><p id="banner">Un instant…</p>',
    );
    const { status, stdout } = check();
    expect(stdout).toContain('still loads');
    expect(status).toBe(1);
  });
});
