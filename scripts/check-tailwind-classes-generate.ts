import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { parseSync } from 'oxc-parser';
import { forEachDescendant } from '../lint-rules/ast-walk.js';
import { buildClassStringVisitors } from '../lint-rules/class-strings.js';

const ROOT = resolve(import.meta.dirname, '..');
const NOT_SHIPPED = /(?:^|\/)(?:node_modules|dist|coverage)\/|\.test(?:-utils)?\./u;
const HTML_CLASSES = /class="([^"]*)"/gu;
const WIDEST_PHONE_BOUND = 400;
const MEDIA_WIDTH =
  /(?<=@media[^{]*)(?<![\d.])([\d.]+)(px|r?em)(?:(?<=width\s*[:<>=]+\s*[\d.]+[a-z]+)|(?=\s*[<>=]+\s*width))/gu;
const SILENT = 'writes no working rule. Use a value or a variant that exists.';
const PHONE_SIZE =
  'keeps a size of letters for a narrow phone. Write one for every screen, such as type-26 or min(15px, 4vw).';

interface SyntaxNode {
  readonly type: string;
  readonly value?: unknown;
}

const splitClasses = (value: string) => value.split(/\s+/u).filter(Boolean);

function listClasses(path: string): string[] {
  const source = readFileSync(path, 'utf8');
  if (path.endsWith('.html')) {
    return [...source.matchAll(HTML_CLASSES)].flatMap((match) => splitClasses(match[1] ?? ''));
  }
  const classes: string[] = [];
  const visitors: Readonly<Record<string, ((node: unknown) => void) | undefined>> =
    buildClassStringVisitors({ filename: path }, (_node: unknown, value: string) =>
      classes.push(...splitClasses(value)),
    );
  const { program } = parseSync(path, source);
  visitors['Program']?.(program);
  forEachDescendant(program, (node: SyntaxNode) => {
    visitors[node.type]?.(node);
    const words = typeof node.value === 'string' ? splitClasses(node.value) : [];
    if (words.length > 1) classes.push(...words);
  });
  return classes;
}

function hasSizeForPhone(css = ''): boolean {
  const widths = /\bfont(?:-size)?:/u.test(css) ? [...css.matchAll(MEDIA_WIDTH)] : [];
  return widths.some(
    ([, amount, unit]) => Number(amount) * (unit === 'px' ? 1 : 16) <= WIDEST_PHONE_BOUND,
  );
}

async function listFaultyClasses(app: string): Promise<string[]> {
  const site = join(app, 'site');
  const fromVite = createRequire(
    createRequire(join(ROOT, 'apps/pragma/package.json')).resolve('@tailwindcss/vite'),
  );
  const tailwind = fromVite.resolve('@tailwindcss/node');
  const { __unstable__loadDesignSystem: loadDesignSystem } = await import(tailwind);
  const { Scanner } = fromVite('@tailwindcss/oxide');
  const { transform } = createRequire(tailwind)('lightningcss');
  const styles = join(site, 'src/styles');
  const system = await loadDesignSystem(readFileSync(join(styles, 'tokens.css'), 'utf8'), {
    base: styles,
  });
  const files = readdirSync(site, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(?:tsx?|html)$/u.test(file) && !NOT_SHIPPED.test(file))
    .map((file) => join(site, file));
  const owners = new Map(files.flatMap((file) => listClasses(file).map((name) => [name, file])));
  const names = [...owners.keys()];
  const isUtility = (name: string) => {
    const parts = name
      .slice(name.lastIndexOf(':') + 1)
      .replace(/^[!-]+/u, '')
      .split('-');
    return parts.some((_, end) =>
      system.utilities.has(parts.slice(0, end).join('-'), 'functional'),
    );
  };
  const isMarker = (name: string) => names.some((other) => other.includes(`.${name}_`));
  const generated: (string | null)[] = system.candidatesToCss(names);
  const phoneSizes = files.flatMap((file) => {
    const content = readFileSync(file, 'utf8');
    const read: string[] = new Scanner({}).scanFiles([
      { content, extension: extname(file).slice(1) },
    ]);
    const rules: (string | null)[] = system.candidatesToCss(read);
    return read
      .filter((_, index) => hasSizeForPhone(rules[index] ?? ''))
      .map((name) => `${file}: ${name} ${PHONE_SIZE}`);
  });
  const silent = names.flatMap((name, index) => {
    const css = generated[index] ?? null;
    const isSilent =
      css === null
        ? isUtility(name) && !isMarker(name)
        : transform({ filename: name, code: Buffer.from(css), errorRecovery: true }).warnings
            .length > 0;
    return isSilent ? [`${String(owners.get(name))}: ${name} ${SILENT}`] : [];
  });
  return [...silent, ...phoneSizes];
}

const named = process.argv.slice(2);
const apps =
  named.length > 0 ? named : readdirSync(join(ROOT, 'apps')).map((app) => join(ROOT, 'apps', app));
const faults = (await Promise.all(apps.map(listFaultyClasses))).flat();
if (faults.length > 0) {
  process.stderr.write(
    `[tailwind-classes-generate] docs/standards/08-styling.md\n  ${faults.join('\n  ')}\n`,
  );
  process.exit(1);
}
