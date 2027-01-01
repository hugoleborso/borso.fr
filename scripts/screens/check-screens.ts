import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { listSourceFiles } from '../source-files.adapter';
import { TEST_FILE_PATTERN } from '../test-file.core';
import { describeDefects } from './defect-report.core';
import {
  listDeclaredRoutes,
  listLiveFaults,
  listLoadingTexts,
  listMemberFaults,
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
    typed: { type: 'boolean', default: false },
  },
});
const [app = ''] = positionals;
const walkFile = join('apps', app, 'test', 'screens', 'screen-walk.ts');
if (app === '' || !existsSync(join('apps', app))) {
  process.stderr.write(
    'usage: pnpm screens <app> [--only <pattern of a screen name>] [--shots <folder>] [--shard <n>/<count>] [--typed] [--skip-build]\nOpens every screen of the application on the six sizes and prints what does not fit. --typed only types in its fields and presses its buttons.\n',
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
const { screenWalk }: { screenWalk: ScreenWalk } = await import(resolve(walkFile));
const readSources = (pattern: string): readonly string[] =>
  listSourceFiles(join('apps', app, 'site', 'src'), pattern)
    .filter((path) => !TEST_FILE_PATTERN.test(path))
    .map((path) => readFileSync(path, 'utf8'));
const declared = listDeclaredRoutes(readSources('**/*.tsx'));
const isReloadOffered = readSources('**/*.ts').some((source) => source.includes('offerReload('));
const loadingTexts = listLoadingTexts(
  listSourceFiles(join('apps', app, 'site', 'src', 'i18n'), '{fr.json,fr/*.json}').map(
    (path): unknown => JSON.parse(readFileSync(path, 'utf8')),
  ),
);
const visits = selectVisits(planVisits(screenWalk), options).filter(
  ({ data }) => !options.typed || data === 'usual',
);
if (visits.length === 0) {
  process.stderr.write(`no screen of ${app} matches ${options.only ?? options.shard}\n`);
  process.exit(1);
}
const shots = options.shots === undefined ? null : resolve(options.shots);
if (shots !== null) mkdirSync(shots, { recursive: true });
const startedAt = Date.now();
const { found, bannersSeen, offersSeen, measured } = await walkScreens({
  folder: join('apps', app, 'dist'),
  walk: screenWalk,
  visits,
  shots,
  loadingTexts,
  isTypedOnly: options.typed,
});
const isBannerLost =
  screenWalk.banner !== undefined &&
  options.only === undefined &&
  !options.typed &&
  bannersSeen.size === 0;
const isOfferLost =
  isReloadOffered && options.only === undefined && !options.typed && offersSeen.size === 0;
const lines = [
  ...listRouteFaults(declared, screenWalk),
  ...listLiveFaults(screenWalk),
  ...listMemberFaults(screenWalk),
  ...(isBannerLost ? ['the banner of the walk shows on no screen'] : []),
  ...(isOfferLost ? ['the offer of the new version shows on no screen'] : []),
  ...describeDefects(found),
];
for (const line of lines) console.log(line);
const seconds = String(Math.round((Date.now() - startedAt) / 1000));
const screens = new Set(visits.map(({ name }) => name)).size;
console.log(
  `[screens] ${app}: ${lines.length === 0 ? 'no defect' : `${String(lines.length)} ${lines.length === 1 ? 'defect' : 'defects'}`} on ${String(screens)} ${screens === 1 ? 'screen' : 'screens and sheets'}, ${String(measured.length)} measures, ${seconds} s`,
);
if (lines.length > 0) process.exitCode = 1;
