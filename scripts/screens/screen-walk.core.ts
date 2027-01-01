// @FollowsBlueprint utils-pure-module
import type {
  Answers,
  Condition,
  ScreenData,
  ScreenWalk,
  WalkedMember,
  WalkedScreen,
  WalkStep,
} from './screen-walk.types';

export interface Visit {
  readonly name: string;
  readonly address: string;
  readonly landsOn: string;
  readonly now: string;
  readonly steps: readonly WalkStep[];
  readonly shows: string | null;
  readonly isLoading: boolean;
  readonly isFailed: boolean;
  readonly isLive: boolean;
  readonly member: WalkedMember | null;
  readonly answers: Answers;
  readonly device: Readonly<Record<string, string>>;
  readonly data: ScreenData;
  readonly conditions: readonly Condition[];
  readonly keptFull: readonly string[];
}

const EVERY_DATA: readonly ScreenData[] = ['usual', 'extreme', 'none'];
const EVERY_CONDITION = ['plain', 'banner', 'offline'] as const;
const OPEN_SHEET = '[role=dialog], [role=alertdialog], dialog[open]';
const DECLARED_ROUTE = /<Route\b(?:(?!<Route\b)[\s\S])*?\spath=("[^"]*"|\{(?:`[^`]*`|[^`{}])+\})/gu;
const WORDS = ' Maximilien-Alexandre Grandchampagne de la Rochefoucauld-Montmorency';
const ONE_WORD = 'Anticonstitutionnellementhexakosioihexekontahexaphobique';

export function listDeclaredRoutes(sources: readonly string[]): readonly string[] {
  const paths = sources.flatMap((source) =>
    [...source.matchAll(DECLARED_ROUTE)].flatMap((match) =>
      match.slice(1).map((quoted) => quoted.slice(1, -1)),
    ),
  );
  return [...new Set(paths)].toSorted();
}

function listTexts(value: unknown, isLoading: boolean): readonly string[] {
  if (typeof value === 'string') return isLoading ? [value] : [];
  return Object.entries(value ?? {}).flatMap(([key, inner]) =>
    listTexts(inner, isLoading || key.split('.').includes('loading')),
  );
}

export function listLoadingTexts(locales: readonly unknown[]): readonly string[] {
  return [...new Set(locales.flatMap((locale) => listTexts(locale, false)))];
}

export function listRouteFaults(
  declared: readonly string[],
  { screens, leftOut, routes }: Pick<ScreenWalk, 'screens' | 'leftOut' | 'routes'>,
): readonly string[] {
  if (declared.length === 0 && routes === undefined)
    return ['the site declares no <Route>, so its walk lists its routes itself'];
  const named = [...screens, ...leftOut].flatMap(({ route }) =>
    route === undefined ? [] : [route],
  );
  const opened = new Set(
    screens.flatMap(({ name, address }) => [name, address.replace(/\?.*/u, '')]),
  );
  return [
    ...declared
      .filter((route) => !named.includes(route))
      .map((route) => `the site declares the route ${route} and the walk does not name it`),
    ...Object.entries({ ...routes })
      .filter(([, screen]) => !opened.has(screen))
      .map(([route, screen]) => `the route ${route} is opened by ${screen}, which no screen is`),
    ...[...new Set(named)]
      .filter((route) => !declared.includes(route))
      .map((route) => `the walk names the route ${route} and the site declares no such route`),
    ...leftOut
      .filter(({ because }) => because.trim() === '')
      .map(({ route }) => `the route ${route} is left out without a reason`),
  ];
}

export function listLiveFaults({ screens }: Pick<ScreenWalk, 'screens'>): readonly string[] {
  const isEveryScreenLive = screens.length > 0 && screens.every(({ isLive }) => isLive === true);
  return isEveryScreenLive
    ? ['the walk marks every screen isLive, so its connection follows no screen']
    : [];
}

export function listMemberFaults({
  screens,
  member,
}: Pick<ScreenWalk, 'screens' | 'member'>): readonly string[] {
  if (member !== undefined) return [];
  return screens
    .filter(({ isOpenedByMember }) => isOpenedByMember === true)
    .map(({ name }) => `${name} is opened by a member, and the walk describes no member`);
}

export function selectVisits(
  visits: readonly Visit[],
  { only = '', shard }: { readonly only?: string | undefined; readonly shard: string },
): readonly Visit[] {
  const named = new RegExp(only, 'u');
  const [own = 1, count = 1] = shard.split('/').map(Number);
  return visits
    .filter(({ name }) => named.test(name))
    .filter((_visit, index) => index % count === own - 1);
}

function addNewVersion(conditions: readonly Condition[], data: ScreenData): readonly Condition[] {
  const isMeasured = conditions.length > 0;
  return isMeasured && data === 'usual' ? [...conditions, 'new version'] : conditions;
}

function planScreen(walk: ScreenWalk, screen: WalkedScreen): readonly Visit[] {
  const conditions = (screen.conditions ?? EVERY_CONDITION).filter(
    (condition) => condition !== 'banner' || walk.banner !== undefined,
  );
  const member = (screen.isOpenedByMember === true ? walk.member : null) ?? null;
  const opened = {
    name: screen.name,
    address: screen.address,
    landsOn: screen.landsOn ?? screen.address,
    now: screen.now ?? walk.now,
    steps: screen.steps ?? [],
    shows: screen.shows ?? null,
    isLoading: screen.isLoading ?? false,
    isFailed: screen.isFailed ?? false,
    isLive: screen.isLive ?? false,
    member,
    answers: { ...walk.answers, ...member?.answers, ...screen.answers },
    device: { ...walk.device, ...screen.device },
    keptFull: [...(walk.keptFull ?? []), ...(screen.keptFull ?? [])],
  };
  const data = screen.data ?? EVERY_DATA;
  const sheets = (screen.sheets ?? []).flatMap((sheet) =>
    (sheet.data ?? data).map((shown) => ({
      ...opened,
      name: `${screen.name} > ${sheet.name}`,
      steps: [...opened.steps, ...sheet.steps],
      shows: sheet.shows ?? OPEN_SHEET,
      answers: { ...opened.answers, ...sheet.answers },
      data: shown,
      conditions: addNewVersion(conditions, shown),
    })),
  );
  return [
    ...data.map((shown) => ({
      ...opened,
      data: shown,
      conditions: addNewVersion(conditions, shown),
    })),
    ...sheets,
  ];
}

export function planVisits(walk: ScreenWalk): readonly Visit[] {
  return walk.screens.flatMap((screen) => planScreen(walk, screen));
}

function stretchText(text: string, length: number, isOneWord: boolean): string {
  if (text === '') return text;
  const stretched = isOneWord
    ? `${text.replaceAll(/\s/gu, '')}${ONE_WORD.repeat(length)}`
    : `${text}${WORDS.repeat(length)}`;
  return stretched.slice(0, length).trim();
}

export function selectLongestTexts(
  route: string,
  longest: ScreenWalk['longestTexts'],
): ScreenWalk['longestTexts'] {
  const own = Object.entries(longest)
    .filter(([name]) => name.startsWith(`${route} `))
    .map(([name, length]) => [name.slice(route.length + 1), length]);
  return { ...longest, ...Object.fromEntries(own) };
}

export function stretchTexts(
  value: unknown,
  longest: ScreenWalk['longestTexts'],
  isOneWord = false,
  length?: number,
): unknown {
  if (Array.isArray(value))
    return value.map((item, index) => stretchTexts(item, longest, index % 2 === 0, length));
  if (typeof value === 'object' && value !== null)
    return Object.fromEntries(
      Object.entries(value).map(([name, inner]) => [
        name,
        stretchTexts(inner, longest, isOneWord, longest[name]),
      ]),
    );
  return typeof value === 'string' && length !== undefined
    ? stretchText(value, length, isOneWord)
    : value;
}

export function emptyLists(value: unknown): unknown {
  if (Array.isArray(value)) return [];
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([name, inner]) => [name, emptyLists(inner)]),
  );
}

export interface FoundAnswer {
  readonly route: string;
  readonly params: Readonly<Record<string, string>>;
  readonly answer: Answers[string];
}

export function findAnswer(answers: Answers, method: string, path: string): FoundAnswer | null {
  const asked = `${method} ${path}`.split('/');
  for (const [route, answer] of Object.entries(answers)) {
    const names = route.split('/');
    const isEnded = names.at(-1) !== '*';
    if (asked.length < names.length || (isEnded && asked.length > names.length)) continue;
    const parts = asked.map((given, index) => ({ given, name: names[index] ?? '*' }));
    const fits = parts.every(
      ({ name, given }) => name === '*' || name.startsWith(':') || name === given,
    );
    if (!fits) continue;
    const params = parts
      .filter(({ name }) => name.startsWith(':'))
      .map(({ name, given }) => [name.slice(1), decodeURIComponent(given)] as const);
    return { route, answer, params: Object.fromEntries(params) };
  }
  return null;
}
