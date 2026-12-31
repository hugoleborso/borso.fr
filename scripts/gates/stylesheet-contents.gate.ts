import postcss, { type Declaration, type Rule } from 'postcss';
import { numberLines } from './lines.utils.ts';
import type { Repository } from './repository.types.ts';
import { defineGate, type Finding, judgeFindings, type Subject } from './runner.core.ts';

const TRANSPARENT = new Set(['media', 'supports', 'container', 'layer']);
const EXCEPTION_OPENS = /@third-party-dom[ \t]+[A-Za-z0-9_-]+[ \t]*:/u;
const EXCEPTION_CLOSES = /@end-third-party-dom/u;
const STYLED_SOURCE = /^apps\/.+\/site\/.+\.(?:css|ts|tsx|html)$/u;
const KEPT_LARGE_TEXT = /--text-ticket-|--line-height|--letter-spacing/u;
const PIXELS = String.raw`(?:[2-9][0-9]|[0-9]{3,})(?:\.[0-9]+)?px`;
const ROOT_EMS = String.raw`(?:1\.(?:2[5-9]|[3-9])[0-9]*|(?:[2-9]|[0-9]{2,})(?:\.[0-9]+)?)rem`;
const LARGE = `(?:${PIXELS}|${ROOT_EMS})`;
const LARGE_OR_EM = `(?:${PIXELS}|${ROOT_EMS}|${ROOT_EMS.replace(/rem$/u, 'em')})`;
const EARLIER_TERM = String.raw`[^()]*(?:\([^()]*\))?[^()]*,`;
const LARGE_FIXED_TEXT = new RegExp(
  [
    `--text-[a-z0-9-]+: *${LARGE};`,
    String.raw`(?:text-\[(?:length:)?|\[font-size:)(?:calc\()?${LARGE}\)?\]`,
    String.raw`text-\[(?:length:)?clamp\(${LARGE_OR_EM}`,
    String.raw`text-\[(?:length:)?max\((?:${EARLIER_TERM}_*)?${LARGE}`,
    String.raw`font(?:-size: *|: *|:(?:[^\];"}/()]|\([^()]*\))*[ _])(?:calc\(${LARGE_OR_EM}\)|(?:clamp\(|max\((?:${EARLIER_TERM}[ _]*)?)?${LARGE_OR_EM}(?:[^0-9a-z]|$))`,
  ].join('|'),
  'gu',
);

interface StyledPart extends Subject {
  readonly listFindings: (repository: Repository) => readonly Finding[];
}

function readLine({ source }: Rule | Declaration): number {
  return source?.start?.line ?? 1;
}

function findContainers(rule: Rule): string[] | null {
  const names: string[] = [];
  for (let parent = rule.parent; parent?.type !== 'root'; parent = parent?.parent) {
    if (parent?.type !== 'atrule' || !('name' in parent)) return null;
    if (!TRANSPARENT.has(String(parent.name))) return null;
    names.push(String(parent.name));
  }
  return names;
}

function findSelectorProblem(selector: string, isLayered: boolean): string | null {
  const unquoted = selector.replace(/"[^"]*"|'[^']*'/gu, '').trim();
  if (/\.[A-Za-z_-]/u.test(unquoted)) return 'a class selector';
  if (unquoted.includes('#') && unquoted !== '#root') return 'an id selector';
  return isLayered || unquoted === ':root' ? null : 'an unlayered rule';
}

function listExceptions(css: string): { readonly from: number; readonly to: number }[] {
  const exceptions: { readonly from: number; readonly to: number }[] = [];
  let from: number | null = null;
  for (const { line, text } of numberLines(css)) {
    if (EXCEPTION_OPENS.test(text)) from = line;
    else if (EXCEPTION_CLOSES.test(text) && from !== null) {
      exceptions.push({ from, to: line });
      from = null;
    }
  }
  return exceptions;
}

function listRuleFindings(css: string): Finding[] {
  const exceptions = listExceptions(css);
  const findings: Finding[] = [];
  postcss.parse(css).walkRules((rule) => {
    const containers = findContainers(rule);
    if (containers === null) return;
    const line = readLine(rule);
    const isException = exceptions.some(({ from, to }) => line >= from && line <= to);
    for (const selector of rule.selectors) {
      const problem = findSelectorProblem(selector, containers.includes('layer'));
      if (problem === null || (problem === 'a class selector' && isException)) continue;
      findings.push({ line, why: `${selector.replace(/\s+/gu, ' ')} is ${problem}` });
    }
  });
  return findings;
}

function listPerElementTokenFindings(css: string): Finding[] {
  const declared = new Set<string>();
  const readings: { readonly name: string; readonly line: number }[] = [];
  postcss.parse(css).walkDecls((declaration) => {
    const { parent } = declaration;
    const isTheme = parent?.type === 'atrule' && 'name' in parent && parent.name === 'theme';
    const isRoot = parent?.type === 'rule' && 'selectors' in parent;
    if (isTheme || (isRoot && String(parent.selectors).split(',').includes(':root'))) {
      declared.add(declaration.prop);
    }
    if (!isTheme || ('params' in parent && /\binline\b/u.test(String(parent.params)))) return;
    for (const [, name = ''] of declaration.value.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/gu)) {
      readings.push({ name, line: readLine(declaration) });
    }
  });
  return readings
    .filter(({ name }) => !declared.has(name))
    .map(({ name, line }) => ({
      line,
      why: `var(${name}) is a per-element var() in a static @theme`,
    }));
}

function listStylesheetFindings(css: string): Finding[] {
  return [
    ...listRuleFindings(css),
    ...listPerElementTokenFindings(css),
    ...numberLines(css)
      .filter(({ text }) => text.includes('font-feature-settings'))
      .map(({ line }) => ({
        line,
        why: 'font-feature-settings overrides every font-variant utility on the page, whatever the layer. Use the utility (tabular-nums, lining-nums, ...) on the element',
      })),
  ];
}

function listLargeTextFindings(source: string): Finding[] {
  return numberLines(source)
    .filter(({ text }) => text.includes('text-') || text.includes('font'))
    .flatMap(({ line, text }) =>
      [...text.matchAll(LARGE_FIXED_TEXT)]
        .filter(([size]) => !KEPT_LARGE_TEXT.test(size))
        .map(([size]) => ({
          line,
          why: `${size} is a large text that keeps its size on every screen. Write type-<whole px>, or min(<size>, <px / 3.75>vw)`,
        })),
    );
}

function listUndeclaredProperties(folder: string, { list, read }: Repository): string[] {
  const sources = list(new RegExp(`^${folder}/.+\\.(?:css|ts|tsx|js|json|html)$`, 'u')).map(
    (path) => ({ path, text: read(path) }),
  );
  const declared = new Set(
    sources.flatMap(({ text }) =>
      [...text.matchAll(/(--[a-z0-9-]+)['"]?\]?:|setProperty\('(--[a-z0-9-]+)/gu)].map(
        ([, named, set]) => named ?? set,
      ),
    ),
  );
  const readings = sources
    .filter(({ path }) => /\.(?:css|tsx?)$/u.test(path))
    .flatMap(({ text }) => [...text.matchAll(/\((?:[a-z-]+:)?(--[a-z0-9-]+)(,?)/gu)])
    .filter(([, name = '', fallback]) => fallback === '' && !name.endsWith('-'))
    .map(([, name = '']) => name);
  return [...new Set(readings)].filter((name) => !declared.has(name)).toSorted();
}

function listApplicationParts(stylesheets: readonly string[], { list }: Repository): StyledPart[] {
  const applications = [
    ...new Set(list(STYLED_SOURCE).map((path) => path.split('/', 2).join('/'))),
  ];
  return applications.map((application) => ({
    at: application,
    listFindings: (repository) => {
      const own = stylesheets.filter((path) => path.startsWith(`${application}/`));
      const undeclared = listUndeclaredProperties(`${application}/site/src`, repository);
      return [
        ...(own.length > 1
          ? [{ why: `${application} ships more than one stylesheet: ${own.join(', ')}` }]
          : []),
        ...(undeclared.length > 0
          ? [{ why: `the site reads a property nothing declares: ${undeclared.join(' ')}` }]
          : []),
      ];
    },
  }));
}

function listFixedClassFindings(html: string): Finding[] {
  return [...html.matchAll(/\bclass="([^"]*)"/gu)]
    .filter(([, classes = '']) => /(?:^|[\s:!])fixed(?:$|[\s!])/u.test(classes))
    .map(({ index }) => ({
      line: html.slice(0, index).split('\n').length,
      why: '`fixed` slides off the screen with the page. Write `pinned`, from `@borso/shared/styles/pinned`',
    }));
}

const STARTS = [
  ['keepLargeTextInItsBox()', 'so its large texts can leave their box'],
  ['followPageSlide()', 'so its `pinned` elements slide off the screen with the page'],
] as const;

function listMissingStarts(at: string, source: string): readonly Finding[] {
  return STARTS.filter(([call]) => !source.includes(call)).map(([call, consequence]) => ({
    why: `${at} never calls ${call}, ${consequence}`,
  }));
}

export const gate = defineGate<StyledPart>({
  judgedOn: 'tree',
  scope: /^. apps\/.*\.(?:css|tsx?|html)$/u,
  subjects: (repository) => {
    const { list } = repository;
    const stylesheets = list(/^apps\/[^/]+\/site\/.*\.css$/u);
    return [
      ...stylesheets.map((at) => ({
        at,
        listFindings: ({ read }: Repository) => listStylesheetFindings(read(at)),
      })),
      ...list(STYLED_SOURCE).map((at) => ({
        at,
        listFindings: ({ read }: Repository) => listLargeTextFindings(read(at)),
      })),
      ...list(/^apps\/[^/]+\/site\/src\/(?:.+\/)?main\.tsx$/u).map((at) => ({
        at,
        listFindings: ({ read }: Repository) => listMissingStarts(at, read(at)),
      })),
      ...list(/^apps\/[^/]+\/site\/(?:.+\/)?[^/]+\.html$/u).map((at) => ({
        at,
        listFindings: ({ read }: Repository) => listFixedClassFindings(read(at)),
      })),
      ...listApplicationParts(stylesheets, repository),
    ];
  },
  judge: ({ listFindings }, repository) => judgeFindings(listFindings(repository)),
  advice:
    'An application keeps one CSS file, holding `@import "tailwindcss"`, its `@theme` block, its `@keyframes`, and the base rules it cannot write as utilities, inside `@layer base`. A class selector belongs on the JSX element as a utility, except a library that renders its own DOM, between /* @third-party-dom <id>: <reason> */ and /* @end-third-party-dom */. A token whose value differs per element goes in `@theme inline`. See docs/standards/08-styling.md and docs/knowledge/tailwind-v4-theme-and-preflight-traps.md.',
});
