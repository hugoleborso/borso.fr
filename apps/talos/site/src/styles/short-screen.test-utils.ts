import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Screen {
  readonly width: number;
  readonly height: number;
}

const STYLES_FOLDER = dirname(fileURLToPath(import.meta.url));
const COMPONENTS_FOLDER = resolve(STYLES_FOLDER, '../components');
const PIXELS_PER_REM = 16;
const PIXELS_PER_STEP = 4;
const SHORT_PREFIX = 'short:';
const SHORT_VARIANT_PATTERN =
  /@custom-variant short \(@media \(max-height: (?<rems>[\d.]+)rem\)\);/u;

function readShortLimit(): number {
  const tokens = readFileSync(resolve(STYLES_FOLDER, 'tokens.css'), 'utf8');
  const rems = SHORT_VARIANT_PATTERN.exec(tokens)?.groups?.rems;
  if (rems === undefined) throw new Error('tokens.css declares no short variant');
  return Number(rems) * PIXELS_PER_REM;
}

export function readTextTokens(): number[] {
  const tokens = readFileSync(resolve(STYLES_FOLDER, 'tokens.css'), 'utf8');
  return [...tokens.matchAll(/--text-[a-z-]*[a-z]: (?<pixels>[\d.]+)px;/gu)]
    .filter(([declaration]) => !/--text-[\w-]+--/u.test(declaration))
    .map(({ groups }) => Number(groups?.pixels));
}

export function isShort(screen: Screen): boolean {
  return screen.height <= readShortLimit();
}

function readClassNames(file: string, anchor: string): string[] {
  const source = readFileSync(resolve(COMPONENTS_FOLDER, file), 'utf8');
  const literals = [...source.matchAll(/(?<quote>["'])(?<text>[^"'\n]*)\k<quote>/gu)];
  const found = literals
    .map(({ groups }) => groups?.text ?? '')
    .find((text) => text.includes(anchor));
  if (found === undefined) throw new Error(`${file} holds no class name with ${anchor}`);
  return found.split(' ');
}

export function measureUtility(
  { file, anchor, utilities }: { file: string; anchor: string; utilities: readonly string[] },
  screen: Screen,
): number {
  const classNames = readClassNames(file, anchor);
  const readSteps = (prefix: string): number | undefined => {
    const steps = utilities.flatMap((utility) =>
      classNames
        .filter((className) => className.startsWith(`${prefix}${utility}-`))
        .map((className) => Number(className.slice(`${prefix}${utility}-`.length))),
    );
    return steps.at(0);
  };
  const steps = (isShort(screen) ? readSteps(SHORT_PREFIX) : undefined) ?? readSteps('');
  if (steps === undefined || Number.isNaN(steps)) {
    throw new Error(`${file} sets no ${utilities.join(' or ')} beside ${anchor}`);
  }
  return steps * PIXELS_PER_STEP;
}

export function measureVariable(
  { file, name }: { file: string; name: string },
  screen: Screen,
): number {
  const source = readFileSync(resolve(COMPONENTS_FOLDER, file), 'utf8');
  const readRems = (prefix: string): string | undefined =>
    new RegExp(`[\\s'"]${prefix}\\[${name}:(?<rems>[\\d.]+)rem\\]`, 'u').exec(source)?.groups?.rems;
  const rems = (isShort(screen) ? readRems(SHORT_PREFIX) : undefined) ?? readRems('');
  if (rems === undefined) throw new Error(`${file} sets no ${name}`);
  return Number(rems) * PIXELS_PER_REM;
}

export interface ScreenState {
  readonly isOffline?: boolean;
  readonly hasFailed?: boolean;
  readonly hasTwoActions?: boolean;
}

function readRoomNumber(source: string, name: string, screen: Screen, hasFailed: boolean): number {
  const failed = String.raw`has-\[\[data-load-failed\]\]:`;
  const states = hasFailed ? [failed, ''] : [''];
  const sizes = isShort(screen) ? [SHORT_PREFIX, ''] : [''];
  const prefixes = states.flatMap((state) => sizes.map((size) => `${size}${state}`));
  const found = prefixes
    .map((prefix) =>
      new RegExp(`[\\s']${prefix}\\[${name}:(?<amount>[\\d.]+)(?:rem)?\\]`, 'u').exec(source),
    )
    .find((match) => match !== null)?.groups?.amount;
  if (found === undefined) throw new Error(`the source sets no ${name}`);
  return Number(found);
}

export function measureRoom(file: string, screen: Screen, state: ScreenState = {}): number {
  const source = readFileSync(resolve(COMPONENTS_FOLDER, file), 'utf8');
  const shell = 'organisms/AppShell.tsx';
  const banner =
    state.isOffline === true
      ? measureVariable({ file: shell, name: '--offline-banner-height' }, screen)
      : 0;
  const frame =
    screen.height - measureVariable({ file: shell, name: '--tab-bar-room' }, screen) - banner;
  const hasFailed = state.hasFailed ?? false;
  const content = readRoomNumber(source, '--content', screen, hasFailed) * PIXELS_PER_REM;
  const shares = readRoomNumber(source, '--shares', screen, hasFailed);
  const action =
    state.hasTwoActions === true
      ? Number(/--second-action:(?<rems>[\d.]+)rem\]/u.exec(source)?.groups?.rems) * PIXELS_PER_REM
      : 0;
  const limits = /\[--room:clamp\((?<least>[\d.]+)rem,.*,(?<most>[\d.]+)rem\)\]/u.exec(
    source,
  )?.groups;
  const least = Number(limits?.least) * PIXELS_PER_REM;
  const most = Number(limits?.most) * PIXELS_PER_REM;
  return Math.min(most, Math.max(least, (frame - content - action) / shares));
}
