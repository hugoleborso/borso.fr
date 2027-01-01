import { readObject } from './json.utils.ts';
import type { Repository } from './repository.types.ts';
import { defineGate, type Finding, judgeFindings, type Subject } from './runner.core.ts';

const SHARED_FOLDER = 'packages/shared/build/';
const OLDEST_ENGINE = 'ES2022';
const OWN_KEYS = new Set(['extends', 'compilerOptions']);
const OWN_OPTIONS = new Set(['paths', 'types']);
const TYPES_OF_A_BUNDLER = /\/client$/u;
const ROUTER_TYPE = '@api/app';
const API_CODE = /(?:^|\/)api(?:\/|$)/u;
const API_FOLDER_IN_A_BUNDLE = /\bapi\/src\b/u;

interface Program {
  readonly file: string;
  readonly shared: string;
  readonly code: RegExp;
  readonly engine: Readonly<Record<string, unknown>>;
}

const PROGRAMS: readonly Program[] = [
  {
    file: 'tsconfig.site.json',
    shared: 'site-program.tsconfig.json',
    code: /^apps\/[^/]+\/site\/src\/.+\.tsx?$/u,
    engine: {
      target: OLDEST_ENGINE,
      lib: [OLDEST_ENGINE, 'DOM', 'DOM.Iterable'],
      types: ['vite/client'],
      strict: true,
      noImplicitAny: undefined,
    },
  },
  {
    file: 'tsconfig.sw.json',
    shared: 'worker-program.tsconfig.json',
    code: /^apps\/[^/]+\/site\/src\/.+\.worker\.ts$/u,
    engine: {
      target: undefined,
      lib: [OLDEST_ENGINE, 'WebWorker'],
      types: [],
      strict: undefined,
      noImplicitAny: undefined,
    },
  },
  {
    file: 'tsconfig.sw.json',
    shared: 'public-worker-program.tsconfig.json',
    code: /^apps\/[^/]+\/site\/public\/(?!stockfish\/).+\.m?js$/u,
    engine: {
      target: undefined,
      lib: undefined,
      types: undefined,
      checkJs: true,
      strict: undefined,
      noImplicitAny: undefined,
    },
  },
];

interface JudgedProgram extends Subject {
  readonly program: Program;
  readonly app: string | null;
}

function listJudgedPrograms({ list, has }: Repository): JudgedProgram[] {
  return PROGRAMS.flatMap((program) => {
    const apps = new Set(list(program.code).map((path) => path.split('/', 2).join('/')));
    const shared = `${SHARED_FOLDER}${program.shared}`;
    return [
      ...(has(shared) ? [{ at: shared, program, app: null }] : []),
      ...[...apps].map((app) => ({ at: `${app}/${program.file}`, program, app })),
    ];
  });
}

function listEngineFindings(options: Readonly<Record<string, unknown>>, { engine }: Program) {
  return Object.entries(engine)
    .filter(([name, value]) => JSON.stringify(options[name]) !== JSON.stringify(value))
    .map(([name, value]) => ({
      why: `${name} is ${JSON.stringify(options[name]) ?? 'absent'} where the code of a browser needs ${JSON.stringify(value) ?? 'none'}`,
    }));
}

function listOwnFindings(app: string, { file, shared }: Program, repository: Repository) {
  const readIfThere = (path: string) =>
    readObject(JSON.parse(repository.has(path) ? repository.read(path) : '{}'));
  const own = readIfThere(`${app}/${file}`);
  const options = readObject(own.compilerOptions);
  const types = Array.isArray(options.types) ? options.types.map(String) : [];
  const paths = Object.entries(readObject(options.paths));
  const bundle = repository.has(`${app}/vite.config.ts`)
    ? repository.read(`${app}/vite.config.ts`)
    : '';
  const typecheck = String(readObject(readIfThere(`${app}/package.json`).scripts).typecheck);
  const findings: readonly (Finding | false)[] = [
    own.extends !== `../../${SHARED_FOLDER}${shared}` && {
      why: `does not extend ../../${SHARED_FOLDER}${shared}, so this code can call a function its browsers lack`,
    },
    ...Object.keys(own).map((key) => !OWN_KEYS.has(key) && { why: `sets ${key} on its own` }),
    ...Object.keys(options).map(
      (name) => !OWN_OPTIONS.has(name) && { why: `sets ${name} on its own` },
    ),
    ...types.map(
      (name) =>
        !TYPES_OF_A_BUNDLER.test(name) && {
          why: `reads the types of ${name}, no browser has them`,
        },
    ),
    ...paths.map(
      ([name, targets]) =>
        name !== ROUTER_TYPE &&
        [targets]
          .flat()
          .map(String)
          .some((target) => API_CODE.test(target)) && {
          why: `gives ${name} the types of the API, so its code enters the site unread. Only ${ROUTER_TYPE} may`,
        },
    ),
    API_FOLDER_IN_A_BUNDLE.test(bundle) && {
      why: `${app}/vite.config.ts names api/src, so the build puts the code of the API in the site`,
    },
    !typecheck.split(/\s+/u).includes(file) && {
      why: `the typecheck script of ${app}/package.json never reads it`,
    },
  ];
  return findings.filter((finding) => finding !== false);
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope:
    /^. (?:apps\/[^/]+\/(?:package\.json$|vite\.config\.ts$|tsconfig\.(?:site|sw)\.json$|site\/(?:src\/.+\.tsx?|public\/.+\.m?js)$)|packages\/shared\/build\/[^/]+-program\.tsconfig\.json$)/u,
  subjects: listJudgedPrograms,
  judge: ({ at, program, app }, repository) =>
    judgeFindings(
      app === null
        ? listEngineFindings(
            readObject(readObject(JSON.parse(repository.read(at))).compilerOptions),
            program,
          )
        : listOwnFindings(app, program, repository),
    ),
  advice:
    'lib and target say what the visitor’s browser has, never what the code asks for. Keep them, whatever tsc advises, and write the line with an older function, such as [...list].sort(). See docs/dantotsus/the-sort-the-browser-did-not-have.md.',
});
