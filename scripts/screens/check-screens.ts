import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { listSourceFiles } from '../source-files.adapter';
import { TEST_FILE_PATTERN } from '../test-file.core';
import { describeDefects } from './defect-report.core';
import {
  listDeclaredRoutes,
  listLoadingTexts,
  listRouteFaults,
  planVisits,
  selectVisits,
} from './screen-walk.core';
import type { ScreenWalk } from './screen-walk.types';
import { walkScreens } from './walk-screens';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: 'string' },
    shots: { type: 'string' },
    shard: { type: 'string', default: '1/1' },
    'skip-build': { type: 'boolean', default: false },
  },
});
const [app = ''] = positionals;
const walkFile = join('apps', app, 'test', 'screens', 'screen-walk.ts');
if (app === '' || !existsSync(join('apps', app))) {
  process.stderr.write(
    'usage: pnpm screens <app> [--only <pattern of a screen name>] [--shots <folder>] [--shard <n>/<count>] [--skip-build]\nOpens every screen of the application on the six sizes and prints what does not fit. --shots keeps a picture of each defect, and of every screen with --only.\n',
  );
  process.exit(2);
}
if (!existsSync(walkFile)) {
  process.stderr.write(`${app} has no ${walkFile}, so nothing says which screens to open\n`);
  process.exit(1);
}

if (!options['skip-build']) {
  const build = spawnSync('pnpm', ['--filter', `./apps/${app}`, 'run', 'build'], {
    encoding: 'utf8',
  });
  if (build.status !== 0) {
    process.stderr.write(`${build.stdout}${build.stderr}`);
    process.exit(1);
  }
}
if (!existsSync(join('apps', app, 'dist', 'index.html'))) {
  process.stderr.write(`${app} has no build to open, so run the command without --skip-build\n`);
  process.exit(1);
}
const site = mkdtempSync(join(tmpdir(), 'screens-site-'));
process.on('exit', () => {
  rmSync(site, { recursive: true, force: true });
});
cpSync(join('apps', app, 'dist'), site, { recursive: true });
const { screenWalk }: { screenWalk: ScreenWalk } = await import(resolve(walkFile));
const declared = listDeclaredRoutes(
  listSourceFiles(join('apps', app, 'site', 'src'), '**/*.tsx')
    .filter((path) => !TEST_FILE_PATTERN.test(path))
    .map((path) => readFileSync(path, 'utf8')),
);
const loadingTexts = listLoadingTexts(
  listSourceFiles(join('apps', app, 'site', 'src', 'i18n'), '{fr.json,fr/*.json}').map(
    (path): unknown => JSON.parse(readFileSync(path, 'utf8')),
  ),
);
const visits = selectVisits(planVisits(screenWalk), options);
if (visits.length === 0) {
  process.stderr.write(`no screen of ${app} matches ${options.only ?? options.shard}\n`);
  process.exit(1);
}
const shots = options.shots === undefined ? null : resolve(options.shots);
if (shots !== null) mkdirSync(shots, { recursive: true });
const startedAt = Date.now();
const { found, bannersSeen, measured } = await walkScreens({
  folder: site,
  walk: screenWalk,
  visits,
  shots,
  isEveryScreenShot: options.only !== undefined,
  loadingTexts,
});
const isBannerLost =
  screenWalk.banner !== undefined && options.only === undefined && bannersSeen.size === 0;
const lines = [
  ...listRouteFaults(declared, screenWalk),
  ...(isBannerLost ? ['the banner of the walk shows on no screen'] : []),
  ...describeDefects(found),
];
for (const line of lines) console.log(line);
const seconds = String(Math.round((Date.now() - startedAt) / 1000));
const screens = new Set(visits.map(({ name }) => name)).size;
console.log(
  `[screens] ${app}: ${lines.length === 0 ? 'no defect' : `${String(lines.length)} ${lines.length === 1 ? 'defect' : 'defects'}`} on ${String(screens)} ${screens === 1 ? 'screen' : 'screens and sheets'}, ${String(measured.length)} measures, ${seconds} s`,
);
if (lines.length > 0) process.exitCode = 1;
