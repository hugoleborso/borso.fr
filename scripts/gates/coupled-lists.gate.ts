import type { Repository } from './repository.types.ts';
import {
  declareUnreadable,
  defineGate,
  HOLDS,
  judgeFindings,
  refuseAs,
  type Subject,
  type Verdict,
} from './runner.core.ts';

const PREVIEW_STACK = 'apps/pragma/cdk/lib/stack.ts';
const PREVIEW_DECISION = 'docs/adr/2026-08-09T1654-pragma-previews-clone-production.md';
const LAYERS = 'scripts/blueprints/blueprint-utils.ts';
const NAMING_STANDARD = 'docs/standards/01-naming.md';
const NAMING_SECTION =
  /^## A file name says what the file contains\n([\s\S]*?)(?:^## |(?![\s\S]))/mu;

interface CoupledPair extends Subject {
  readonly compare: (repository: Repository) => Verdict;
}

function listQuoted(text: string): string[] {
  return [...text.matchAll(/'([a-z_]+)'/gu)].map(([, name = '']) => name);
}

function readStackTables(stack: string, clonedList: string): string[] | null {
  const body = new RegExp(`${clonedList}: \\[([^\\]]*)\\]`, 'u').exec(stack)?.[1];
  if (body === undefined) return null;
  const spread = [...body.matchAll(/\.\.\.([A-Z_]+)/gu)].map(([, name = '']) =>
    new RegExp(`const ${name} = \\[([^\\]]*)\\]`, 'u').exec(stack),
  );
  if (spread.includes(null)) return null;
  const names = [body, ...spread.map((constant) => constant?.[1] ?? '')].flatMap(listQuoted);
  return [...new Set(names)].toSorted();
}

function readDecidedTables(decision: string, clonedList: string): string[] {
  const row = decision.split('\n').find((line) => line.startsWith(`| \`${clonedList}\` |`)) ?? '';
  const names = [...(row.split('|')[2] ?? '').matchAll(/`([a-z_]+)`/gu)].map(
    ([, name = '']) => name,
  );
  return [...new Set(names)].toSorted();
}

function compareClonedTables(clonedList: string, { read }: Repository): Verdict {
  const inStack = readStackTables(read(PREVIEW_STACK), clonedList);
  const decided = readDecidedTables(read(PREVIEW_DECISION), clonedList);
  if (inStack === null) {
    return declareUnreadable(`${clonedList}, or a constant it spreads, is not an array here`);
  }
  if (decided.length === 0) {
    return declareUnreadable(
      `${PREVIEW_DECISION} has no '| \`${clonedList}\` |' row naming a table`,
    );
  }
  if (inStack.join(' ') === decided.join(' ')) return HOLDS;
  return refuseAs(
    `puts [${inStack.join(' ')}] in ${clonedList} and ${PREVIEW_DECISION} puts [${decided.join(' ')}] there. Amend the ADR in the same commit that changes what a preview copies. See docs/dantotsus/the-commit-that-reversed-an-adr-without-touching-it.md`,
  );
}

function compareLayerSuffixes({ read }: Repository): Verdict {
  const suffixes = [...read(LAYERS).matchAll(/^ {2}\['(\.[a-z.]+\.ts)',/gmu)].map(
    ([, suffix = '']) => suffix,
  );
  const defined = NAMING_SECTION.exec(read(NAMING_STANDARD))?.[1];
  if (suffixes.length === 0) return declareUnreadable('no suffix read out of LAYER_BY_FILE_SUFFIX');
  if (defined === undefined) return declareUnreadable(`${NAMING_STANDARD} has no suffix section`);
  const definitions = [...defined.matchAll(/^\| `([^`]*)`/gmu)].map(([, name = '']) => name);
  return judgeFindings(
    suffixes
      .filter((suffix) => !definitions.some((definition) => definition.endsWith(suffix)))
      .map((suffix) => ({
        why: `knows the '${suffix}' layer and the suffix table in ${NAMING_STANDARD} does not define it. Add a row, or drop the suffix from LAYER_BY_FILE_SUFFIX`,
      })),
  );
}

export const gate = defineGate<CoupledPair>({
  judgedOn: 'tree',
  scope:
    /^. (?:apps\/pragma\/cdk\/lib\/stack\.ts$|docs\/adr\/2026-08-09T1654-|scripts\/blueprints\/blueprint-utils\.ts$|docs\/standards\/01-naming\.md$)/u,
  subjects: () => [
    ...['tableBlocklist', 'tablesToReplace'].map((clonedList) => ({
      at: PREVIEW_STACK,
      compare: (repository: Repository) => compareClonedTables(clonedList, repository),
    })),
    { at: LAYERS, compare: compareLayerSuffixes },
  ],
  judge: ({ compare }, repository) => compare(repository),
  advice:
    'Two lists that have to agree do not, and each reads correctly alone. See docs/dantotsus/two-copies-that-had-to-agree-and-nothing-made-them.md.',
});
