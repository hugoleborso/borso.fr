export type CaseStyle = 'kebab' | 'camel' | 'pascal' | 'other';

const KEBAB_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CAMEL_PATTERN = /^[a-z][a-z0-9]*([A-Z][a-z0-9]*)+$/;
const PASCAL_PATTERN = /^[A-Z][a-z0-9]*([A-Z][a-z0-9]*)*$/;

export function readNameStem(basename: string): string {
  const firstDot = basename.indexOf('.');
  return firstDot === -1 ? basename : basename.slice(0, firstDot);
}

const NAME_SUFFIX_PATTERN = /\.([a-z0-9-]+)\.[a-z]+$/;

export function readNameSuffix(basename: string): string | null {
  return NAME_SUFFIX_PATTERN.exec(basename)?.[1] ?? null;
}

export function readCaseStyle(stem: string): CaseStyle {
  if (KEBAB_PATTERN.test(stem)) return 'kebab';
  if (CAMEL_PATTERN.test(stem)) return 'camel';
  if (PASCAL_PATTERN.test(stem)) return 'pascal';
  return 'other';
}

export interface FileFact {
  readonly path: string;
  readonly layer: string;
  readonly basename: string;
  readonly exportsHook: boolean;
}

const UNGROUPABLE_LAYER = 'unknown';

function readLayerAndExtensionKey(fact: FileFact): string | null {
  if (fact.layer === UNGROUPABLE_LAYER) return null;
  const extension = fact.basename.endsWith('.tsx') ? 'tsx' : 'ts';
  return `${fact.layer}.${extension}`;
}

export interface Variant {
  readonly name: string;
  readonly count: number;
  readonly examples: readonly string[];
}

export interface Divergence {
  readonly key: string;
  readonly question: string;
  readonly variants: readonly Variant[];
  readonly documentedAnswer?: string;
}

const EXAMPLES_PER_VARIANT = 3;

function buildVariants(
  factsByVariant: ReadonlyMap<string | null, readonly FileFact[]>,
): readonly Variant[] {
  return [...factsByVariant.entries()]
    .flatMap(([name, grouped]) =>
      name === null
        ? []
        : [
            {
              name,
              count: grouped.length,
              examples: grouped
                .map((fact) => fact.path)
                .sort()
                .slice(0, EXAMPLES_PER_VARIANT),
            },
          ],
    )
    .sort((first, second) => {
      const byCount = second.count - first.count;
      return byCount === 0 ? first.name.localeCompare(second.name) : byCount;
    });
}

export function listCaseStyleDivergences(facts: readonly FileFact[]): readonly Divergence[] {
  const divergences: Divergence[] = [];
  for (const [group, layerFacts] of Map.groupBy(facts, readLayerAndExtensionKey)) {
    const factsByStyle = Map.groupBy(layerFacts, (fact) =>
      readCaseStyle(readNameStem(fact.basename)),
    );
    if (group === null || factsByStyle.size < 2) continue;
    divergences.push({
      key: `case-style:${group}`,
      question: `How is the name of a ${group} file written?`,
      variants: buildVariants(factsByStyle),
    });
  }
  return divergences.sort((first, second) => first.key.localeCompare(second.key));
}

const HOOK_SUFFIX_SHAPE = '<name>.hook.ts';

function readHookShape(fact: FileFact): string | null {
  const suffix = readNameSuffix(fact.basename);
  if (!fact.exportsHook || (suffix !== null && suffix !== 'hook')) return null;
  if (suffix === 'hook') return HOOK_SUFFIX_SHAPE;
  return readNameStem(fact.basename).startsWith('use') ? 'use<Name>.ts' : 'no marker in the name';
}

export function listHookNamingDivergences(facts: readonly FileFact[]): readonly Divergence[] {
  const factsByShape = Map.groupBy(facts, readHookShape);
  factsByShape.delete(null);
  if (factsByShape.size < 2) return [];
  return [
    {
      key: 'role-marker:hook',
      question: 'How does a module that exports a hook say so in its name?',
      variants: buildVariants(factsByShape),
      documentedAnswer: HOOK_SUFFIX_SHAPE,
    },
  ];
}

export function countSuffixes(facts: readonly FileFact[]): readonly Variant[] {
  return buildVariants(Map.groupBy(facts, (fact) => readNameSuffix(fact.basename)));
}

const LAYER_IN_THE_NAME = 'the suffix names the layer';
const NO_LAYER_IN_THE_NAME = 'nothing in the name says';

const APPLICATIONS_CONTAINER = 'apps';

function readApplication(path: string): string | null {
  const [container, application] = path.split('/');
  return container === APPLICATIONS_CONTAINER ? (application ?? null) : null;
}

export function listLayerMarkerDivergences(facts: readonly FileFact[]): readonly Divergence[] {
  const divergences: Divergence[] = [];
  for (const [application, applicationFacts] of Map.groupBy(facts, (fact) =>
    readApplication(fact.path),
  )) {
    const factsByShape = Map.groupBy(applicationFacts, (fact) =>
      fact.layer === UNGROUPABLE_LAYER ? NO_LAYER_IN_THE_NAME : LAYER_IN_THE_NAME,
    );
    if (application === null || !factsByShape.has(NO_LAYER_IN_THE_NAME)) continue;
    divergences.push({
      key: `layer-marker:${application}`,
      question: `Does a file in ${application} say which layer it is in?`,
      variants: buildVariants(factsByShape),
      documentedAnswer: LAYER_IN_THE_NAME,
    });
  }
  return divergences;
}

export function listDivergences(facts: readonly FileFact[]): readonly Divergence[] {
  return [
    ...listCaseStyleDivergences(facts),
    ...listHookNamingDivergences(facts),
    ...listLayerMarkerDivergences(facts),
  ].sort((first, second) => first.key.localeCompare(second.key));
}

function countFilesOutsideLeadingVariant(variants: readonly Variant[]): number {
  return variants.slice(1).reduce((total, variant) => total + variant.count, 0);
}

function countFilesOutside(variants: readonly Variant[], answer: string): number {
  return variants
    .filter((variant) => variant.name !== answer)
    .reduce((total, variant) => total + variant.count, 0);
}

export function countDivergentFiles(divergence: Divergence): number {
  return divergence.documentedAnswer === undefined
    ? countFilesOutsideLeadingVariant(divergence.variants)
    : countFilesOutside(divergence.variants, divergence.documentedAnswer);
}

export type BaselineCounts = Readonly<Record<string, number>>;

export function buildBaseline(divergences: readonly Divergence[]): BaselineCounts {
  const counts: Record<string, number> = {};
  for (const divergence of divergences) counts[divergence.key] = countDivergentFiles(divergence);
  return counts;
}

export interface RatchetFailure {
  readonly key: string;
  readonly was: number;
  readonly now: number;
}

export function listRatchetFailures(
  baseline: BaselineCounts,
  current: BaselineCounts,
): readonly RatchetFailure[] {
  const failures: RatchetFailure[] = [];
  for (const [key, now] of Object.entries(current)) {
    const was = baseline[key] ?? 0;
    if (now > was) failures.push({ key, was, now });
  }
  return failures.sort((first, second) => first.key.localeCompare(second.key));
}

export function listStaleBaselineKeys(
  baseline: BaselineCounts,
  current: BaselineCounts,
): readonly string[] {
  return Object.keys(baseline)
    .filter((key) => !(key in current))
    .sort();
}
