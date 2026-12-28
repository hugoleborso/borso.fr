import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseSync } from 'oxc-parser';
import { forEachDescendant } from '../lint-rules/ast-walk.js';
import { buildClassStringVisitors } from '../lint-rules/class-strings.js';

const ROOT = resolve(import.meta.dirname, '..');
const NOT_SHIPPED = /(?:^|\/)(?:node_modules|dist|coverage)\/|\.test(?:-utils)?\./u;
const HTML_CLASSES = /class="([^"]*)"/gu;
const WIDEST_PHONE_BOUND = 400;
const MEDIA_WIDTH = /@media[^{]*?width\s*[:<>=]+\s*([\d.]+)(px|r?em)/gu;

interface SyntaxNode {
  readonly type: string;
  readonly value?: unknown;
  readonly quasis?: readonly { readonly value: { readonly cooked: string } }[];
}

const SILENT = 'writes no working rule. Use a value or a variant that exists.';
const PHONE_SIZE =
  'keeps a size of letters for a narrow phone. Write one for every screen, such as type-26 or min(15px, 4vw).';

const MARKUP = /<[a-z]/u;
const INTERPOLATED = '\0';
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
    const text =
      node.quasis?.map(({ value }) => value.cooked).join(INTERPOLATED) ??
      (typeof node.value === 'string' ? node.value : '');
    const words = MARKUP.test(text)
      ? []
      : splitClasses(text).filter((word) => !word.includes(INTERPOLATED));
    if (words.length > 1 || words[0]?.includes(':') === true) classes.push(...words);
  });
  return classes;
}

function hasSizeForPhone(css: string): boolean {
  if (!/\bfont(?:-size)?:/u.test(css)) return false;
  return [...css.matchAll(MEDIA_WIDTH)].some(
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
  return names.flatMap((name, index) => {
    const css = generated[index] ?? null;
    const isSilent =
      css === null
        ? isUtility(name) && !isMarker(name)
        : transform({ filename: name, code: Buffer.from(css), errorRecovery: true }).warnings
            .length > 0;
    const fault = isSilent ? SILENT : css !== null && hasSizeForPhone(css) ? PHONE_SIZE : null;
    return fault === null ? [] : [`${String(owners.get(name))}: ${name} ${fault}`];
  });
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
