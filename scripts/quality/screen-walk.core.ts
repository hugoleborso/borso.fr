import type { ScreenSize } from '../../packages/shared/interface/screen-sizes.core';
import type {
  ScreenWalk,
  WalkedScreen,
  WalkStep,
} from '../../packages/shared/interface/screen-walk.types';

export type WalkedText = 'seeded' | 'long';

export interface Visit {
  readonly name: string;
  readonly path: string;
  readonly steps: readonly WalkStep[];
  readonly shows: string | null;
  readonly isSheet: boolean;
  readonly isSignedOut: boolean;
}

export const WALKED_TEXTS: readonly WalkedText[] = ['seeded', 'long'];

const DECLARED_ROUTE = /<Route\b[^>]*?\spath="([^"]*)"/gu;
const ROUTE_PARAMETER = /:(\w+)/gu;
const PADDING_WORDS = ' Maximilien-Alexandre Grandchampagne de la Rochefoucauld-Montmorency';

export function listDeclaredRoutes(sources: readonly string[]): readonly string[] {
  const paths = sources.flatMap((source) =>
    [...source.matchAll(DECLARED_ROUTE)].flatMap((match) => match.slice(1)),
  );
  return [...new Set(paths)].toSorted();
}

export function listRouteFaults(
  declared: readonly string[],
  { screens, leftOut }: Pick<ScreenWalk, 'screens' | 'leftOut'>,
): readonly string[] {
  const named = [...screens, ...leftOut].map(({ route }) => route);
  const reasonless = leftOut.filter(({ because }) => because.trim() === '');
  return [
    ...declared
      .filter((route) => !named.includes(route))
      .map((route) => `the route ${route} is declared and the walk does not name it`),
    ...[...new Set(named)]
      .filter((route) => !declared.includes(route))
      .map((route) => `the walk names the route ${route} and the site declares no such route`),
    ...reasonless.map(({ route }) => `the route ${route} is left out without a reason`),
  ];
}

function readSegments(address: string): readonly string[] {
  return address.split(/[?#]/u, 1).flatMap((path) => path.split('/'));
}

function isParameter(segment: string): boolean {
  return segment.startsWith(':');
}

export function findLinkedId(
  route: string,
  addresses: readonly string[],
  declared: readonly string[],
): string | null {
  const wanted = route.split('/');
  const linked = addresses
    .map(readSegments)
    .filter((segments) => !declared.includes(segments.join('/')))
    .find(
      (segments) =>
        segments.length === wanted.length &&
        wanted.every((segment, index) => isParameter(segment) || segment === segments[index]),
    );
  return linked?.[wanted.findIndex(isParameter)] ?? null;
}

function fillRoute(
  route: string,
  ids: ReadonlyMap<string, string>,
  renamed: Readonly<Record<string, string>>,
): string {
  return route.replaceAll(
    ROUTE_PARAMETER,
    (parameter, name: string) => ids.get(renamed[name] ?? name) ?? parameter,
  );
}

function planScreen(screen: WalkedScreen, ids: ReadonlyMap<string, string>): readonly Visit[] {
  const steps = screen.steps ?? [];
  const visit: Visit = {
    name: screen.name === undefined ? screen.route : `${screen.route} (${screen.name})`,
    path: fillRoute(screen.address ?? screen.route, ids, screen.ids ?? {}),
    steps,
    shows: screen.shows ?? null,
    isSheet: false,
    isSignedOut: screen.isSignedOut ?? false,
  };
  const sheets = (screen.sheets ?? []).map((sheet) => ({
    ...visit,
    name: `${visit.name}, sheet ${sheet.name}`,
    steps: [...steps, ...sheet.steps],
    shows: null,
    isSheet: true,
  }));
  return [visit, ...sheets];
}

export function planVisits(
  { screens }: Pick<ScreenWalk, 'screens'>,
  ids: ReadonlyMap<string, string>,
): readonly Visit[] {
  return screens.flatMap((screen) => planScreen(screen, ids));
}

function stretchText(text: string, length: number): string {
  if (text === '') return text;
  return `${text}${PADDING_WORDS.repeat(length)}`.slice(0, length).trim();
}

export function stretchTexts(
  value: unknown,
  longTexts: ScreenWalk['longTexts'],
  length?: number,
): unknown {
  if (Array.isArray(value)) return value.map((item) => stretchTexts(item, longTexts, length));
  if (typeof value === 'object' && value !== null)
    return Object.fromEntries(
      Object.entries(value).map(([name, inner]) => [
        name,
        stretchTexts(inner, longTexts, longTexts[name]),
      ]),
    );
  return typeof value === 'string' && length !== undefined ? stretchText(value, length) : value;
}

interface BatchedAnswers {
  readonly answers: readonly { readonly body: string }[];
}

function isBatchOfAnswers(value: unknown): value is BatchedAnswers {
  return (
    typeof value === 'object' && value !== null && Array.isArray(Reflect.get(value, 'answers'))
  );
}

export function stretchAnswerText(
  text: string,
  isBatch: boolean,
  longTexts: ScreenWalk['longTexts'],
): string {
  const answer: unknown = JSON.parse(text);
  if (!isBatch || !isBatchOfAnswers(answer)) return JSON.stringify(stretchTexts(answer, longTexts));
  const answers = answer.answers.map((batched) => ({
    ...batched,
    body: stretchAnswerText(batched.body, false, longTexts),
  }));
  return JSON.stringify({ ...answer, answers });
}

export function describeWalkFault(
  app: string,
  visit: Pick<Visit, 'name'>,
  size: ScreenSize,
  texts: WalkedText,
  fault: string,
): string {
  return `${app} ${visit.name} at ${String(size.width)} x ${String(size.height)}, ${texts} texts: ${fault}`;
}
