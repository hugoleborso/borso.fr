import { readFileSync } from 'node:fs';

const TOKENS_FILE = 'site/src/styles/tokens.css';
const PIXELS_PER_REM = 16;
const DESKTOP_PIXELS = 1_024;
const PERCENT = 100;
const REMS_PER_STEP = 0.25;
const REMS_BY_TEXT_SIZE: ReadonlyMap<string, string> = new Map([
  ['xl', '1.25rem'],
  ['2xl', '1.5rem'],
  ['3xl', '1.875rem'],
  ['4xl', '2.25rem'],
  ['6xl', '3.75rem'],
]);
const TOKEN_PATTERN = /--[\w-]+|[a-z]+(?:-[a-z]+)*\(|\d*\.?\d+[a-z]*|[-+*/(),]/gu;
const SAFE_AREA_PATTERN = /env\([^)]*\)/gu;
const LENGTH_PATTERN = /^(?<amount>[\d.]+)(?<unit>[a-z]*)$/u;

export interface Screen {
  readonly width: number;
  readonly height: number;
  readonly hasInstallInvitation?: boolean;
  readonly fontPixels?: number;
}

function readBlock(css: string, opening: string): string {
  const start = css.indexOf(opening);
  if (start === -1) throw new Error(`tokens.css holds no ${opening}`);
  return css.slice(start + opening.length, css.indexOf('}', start));
}

function readVariables(block: string): [name: string, value: string][] {
  return [...block.matchAll(/(?<name>--[\w-]+):(?<value>[^;]+);/gu)].map(({ groups }) => [
    groups?.name ?? '',
    groups?.value ?? '',
  ]);
}

function combine(name: string, values: readonly number[]): number {
  const [first = 0, second = 0, third = 0] = values;
  if (name === 'min(') return Math.min(...values);
  if (name === 'max(') return Math.max(...values);
  if (name === 'clamp(') return Math.max(first, Math.min(second, third));
  return first;
}

export function measureCssLength(length: string, screen: Screen): number {
  const css = readFileSync(TOKENS_FILE, 'utf8');
  const { width, height, hasInstallInvitation = false, fontPixels = PIXELS_PER_REM } = screen;
  const isDesktop = width >= DESKTOP_PIXELS;
  const variables = new Map([
    ...readVariables(readBlock(css, '\n  :root {')),
    ...(isDesktop ? readVariables(readBlock(css, '@media (width >= 64rem) {\n    :root {')) : []),
    ...(hasInstallInvitation
      ? readVariables(readBlock(css, ':root:has([data-install-invitation]) {'))
      : []),
  ]);
  const pixelsByUnit = new Map([
    ['', 1],
    ['px', 1],
    ['rem', PIXELS_PER_REM],
    ['vw', width / PERCENT],
    ['svh', height / PERCENT],
    ['dvh', height / PERCENT],
    ['em', fontPixels],
  ]);

  const evaluate = (expression: string): number => {
    const tokens = expression.replaceAll(SAFE_AREA_PATTERN, '0px').match(TOKEN_PATTERN) ?? [];
    let position = 0;
    const take = (): string => tokens[position++] ?? '';

    const readValue = (): number => {
      const token = take();
      if (token.startsWith('--')) return evaluate(variables.get(token) ?? '');
      if (token.endsWith('(')) {
        const values = [readSum()];
        while (take() === ',') values.push(readSum());
        return combine(token, values);
      }
      const { amount, unit = '' } = LENGTH_PATTERN.exec(token)?.groups ?? {};
      const pixels = pixelsByUnit.get(unit);
      if (amount === undefined || pixels === undefined) {
        throw new Error(`cannot measure "${token}" in ${expression}`);
      }
      return Number(amount) * pixels;
    };

    const readProduct = (): number => {
      let product = readValue();
      while (tokens[position] === '*' || tokens[position] === '/') {
        product = take() === '*' ? product * readValue() : product / readValue();
      }
      return product;
    };

    const readSum = (): number => {
      let sum = readProduct();
      while (tokens[position] === '+' || tokens[position] === '-') {
        sum = take() === '+' ? sum + readProduct() : sum - readProduct();
      }
      return sum;
    };

    return readSum();
  };

  return evaluate(length);
}

export function readUtilityValue(utility: string, property: string): string {
  const block = readBlock(readFileSync(TOKENS_FILE, 'utf8'), `@utility ${utility} {`);
  const value = new RegExp(`${property}:([^;]+);`, 'u').exec(block)?.[1];
  if (value === undefined) throw new Error(`${utility} sets no ${property}`);
  return value;
}

function readClassValue(value: string): string | null {
  if (value.startsWith('(--')) return `var${value}`;
  if (value.startsWith('[')) return value.slice(1, -1).replace('length:', '');
  if (/^[\d.]+$/u.test(value)) return `${value} * ${REMS_PER_STEP}rem`;
  return REMS_BY_TEXT_SIZE.get(value) ?? null;
}

export function measureClassLength(element: Element, prefix: string, screen: Screen): number {
  const [length] = [...element.classList]
    .filter((name) => name.startsWith(`${prefix}-`))
    .flatMap((name) => readClassValue(name.slice(prefix.length + 1)) ?? []);
  if (length === undefined) throw new Error(`no ${prefix} length in "${element.className}"`);
  return measureCssLength(length, screen);
}
