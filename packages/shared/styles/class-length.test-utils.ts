const PIXELS_PER_REM = 16;
const PIXELS_PER_STEP = 4;

const LINE_STEPS_BY_TEXT_SIZE: ReadonlyMap<string, string> = new Map([
  ['xs', '4'],
  ['sm', '5'],
  ['base', '6'],
  ['lg', '7'],
  ['xl', '7'],
  ['2xl', '8'],
  ['3xl', '9'],
  ['4xl', '10'],
  ['5xl', '12'],
  ['6xl', '15'],
]);
const SHORT_WINDOW_PATTERN = /@custom-variant short \(@media \(height < (?<pixels>\d+)px\)\);/u;
const REM_PATTERN = /(?<rems>[\d.]+)rem/u;

function readPixels(value: string): number | null {
  const steps = LINE_STEPS_BY_TEXT_SIZE.get(value) ?? value;
  if (/^[\d.]+$/u.test(steps)) return Number(steps) * PIXELS_PER_STEP;
  const rems = value.startsWith('[') ? REM_PATTERN.exec(value)?.groups?.rems : undefined;
  return rems === undefined ? null : Number(rems) * PIXELS_PER_REM;
}

export function readShortWindowLimit(stylesheet: string): number {
  const pixels = SHORT_WINDOW_PATTERN.exec(stylesheet)?.groups?.pixels;
  if (pixels === undefined) throw new Error('the stylesheet declares no short window');
  return Number(pixels);
}

export function measureClassLength(
  classNames: string,
  utility: string,
  isWindowShort: boolean,
): number {
  const names = classNames.split(/\s+/u);
  const readAll = (prefix: string): readonly number[] =>
    names
      .filter((name) => name.startsWith(prefix))
      .flatMap((name) => readPixels(name.slice(prefix.length)) ?? []);
  const shortened = isWindowShort ? readAll(`short:${utility}-`) : [];
  const length = [...shortened, ...readAll(`${utility}-`)].at(0);
  if (length === undefined) throw new Error(`no ${utility} length in "${classNames}"`);
  return length;
}
