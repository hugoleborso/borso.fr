import type { Repository } from './repository.types.ts';

export interface Finding {
  readonly why: string;
  readonly line?: number;
}

export type Verdict =
  | { readonly kind: 'holds' }
  | { readonly kind: 'not-judged' }
  | { readonly kind: 'broken'; readonly findings: readonly [Finding, ...Finding[]] }
  | { readonly kind: 'unreadable'; readonly why: string };

export interface Subject {
  readonly at: string;
}

export type Moment = 'tree' | 'change' | 'session';

export interface Touched {
  readonly paths: ReadonlySet<string>;
  readonly hasRemoval: boolean;
}

export type Selection =
  | { readonly kind: 'all' }
  | { readonly kind: 'touched'; readonly touched: Touched }
  | { readonly kind: 'given'; readonly paths: readonly string[] };

export interface Gate<Judged extends Subject> {
  readonly judgedOn: Moment;
  readonly scope: RegExp;
  readonly subjects: (repository: Repository) => readonly Judged[];
  readonly judge: (subject: Judged, repository: Repository) => Verdict;
  readonly isTouched?: (subject: Judged, touched: Touched) => boolean;
  readonly subjectAt?: (path: string) => Judged;
  readonly mayBeEmpty?: string;
  readonly mayJudgeNone?: string;
  readonly advice: string;
}

export interface Refusal {
  readonly at: string;
  readonly kind: 'broken' | 'unreadable';
  readonly why: string;
}

export interface GateReport {
  readonly found: number;
  readonly read: number;
  readonly notJudged: number;
  readonly refused: number;
  readonly refusals: readonly Refusal[];
  readonly emptiness: string | null;
  readonly advice: string;
}

export interface RunnableGate {
  readonly judgedOn: Moment;
  readonly scope: RegExp;
  readonly canReadGivenPaths: boolean;
  readonly run: (repository: Repository, selection: Selection) => GateReport;
}

export const HOLDS: Verdict = { kind: 'holds' };
export const NOT_JUDGED: Verdict = { kind: 'not-judged' };

const GATE_FOLDER = 'scripts/gates/';
const GATE_SUFFIX = '.gate.ts';
const TEST_SUFFIX = '.test.ts';
const NOTHING_RECOGNISED =
  'the gate recognised nothing to judge, so it cannot answer. Repair what it lists, or give the gate a written reason in `mayBeEmpty`';
const NOTHING_JUDGED =
  'the gate judged none of what it lists, so it cannot answer. Repair what it recognises, or give the gate a written reason in `mayJudgeNone`';

export function judgeFindings(findings: readonly Finding[]): Verdict {
  const [first, ...others] = findings;
  return first === undefined ? HOLDS : { kind: 'broken', findings: [first, ...others] };
}

export function refuseAs(why: string): Verdict {
  return judgeFindings([{ why }]);
}

export function declareUnreadable(why: string): Verdict {
  return { kind: 'unreadable', why };
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function listRefusals(at: string, verdict: Verdict): Refusal[] {
  if (verdict.kind === 'holds' || verdict.kind === 'not-judged') return [];
  if (verdict.kind === 'unreadable') return [{ at, kind: 'unreadable', why: verdict.why }];
  return verdict.findings.map(({ why, line }) => ({
    at: line === undefined ? at : `${at}:${line}`,
    kind: 'broken',
    why,
  }));
}

function judgeOrSayWhyNot<Judged extends Subject>(
  gate: Gate<Judged>,
  subject: Judged,
  repository: Repository,
): Verdict {
  try {
    return gate.judge(subject, repository);
  } catch (error) {
    return declareUnreadable(describeError(error));
  }
}

function selectSubjects<Judged extends Subject>(
  gate: Gate<Judged>,
  found: readonly Judged[],
  selection: Selection,
): readonly Judged[] {
  const { isTouched } = gate;
  if (selection.kind !== 'touched' || isTouched === undefined) return found;
  return found.filter((subject) => isTouched(subject, selection.touched));
}

function listSubjects<Judged extends Subject>(
  gate: Gate<Judged>,
  repository: Repository,
  selection: Selection,
): readonly Judged[] {
  if (selection.kind === 'given' && gate.subjectAt !== undefined) {
    return selection.paths.map(gate.subjectAt);
  }
  return gate.subjects(repository);
}

function readSubjects<Judged extends Subject>(
  gate: Gate<Judged>,
  repository: Repository,
  selection: Selection,
): readonly Judged[] | string {
  try {
    return listSubjects(gate, repository, selection);
  } catch (error) {
    return `the gate cannot list what it judges: ${describeError(error)}`;
  }
}

function refuseToAnswer<Judged extends Subject>({ advice }: Gate<Judged>, why: string): GateReport {
  const refusals: readonly Refusal[] = [{ at: 'the repository', kind: 'unreadable', why }];
  return { found: 0, read: 0, notJudged: 0, refused: 1, refusals, emptiness: null, advice };
}

function reportEmptiness<Judged extends Subject>(gate: Gate<Judged>): GateReport {
  const { mayBeEmpty, advice } = gate;
  if (mayBeEmpty === undefined) return refuseToAnswer(gate, NOTHING_RECOGNISED);
  return {
    found: 0,
    read: 0,
    notJudged: 0,
    refused: 0,
    refusals: [],
    emptiness: mayBeEmpty,
    advice,
  };
}

function runGate<Judged extends Subject>(
  gate: Gate<Judged>,
  repository: Repository,
  selection: Selection,
): GateReport {
  const found = readSubjects(gate, repository, selection);
  if (typeof found === 'string') return refuseToAnswer(gate, found);
  if (found.length === 0) return reportEmptiness(gate);
  const read = selectSubjects(gate, found, selection);
  const judged = read.map((subject) => ({
    at: subject.at,
    verdict: judgeOrSayWhyNot(gate, subject, repository),
  }));
  const notJudged = judged.filter(({ verdict }) => verdict.kind === 'not-judged').length;
  if (selection.kind === 'all' && notJudged === read.length && gate.mayJudgeNone === undefined) {
    return refuseToAnswer(gate, NOTHING_JUDGED);
  }
  const refusalsBySubject = judged
    .map(({ at, verdict }) => listRefusals(at, verdict))
    .filter((refusals) => refusals.length > 0);
  return {
    found: found.length,
    read: read.length,
    notJudged,
    refused: refusalsBySubject.length,
    refusals: refusalsBySubject.flat(),
    emptiness: null,
    advice: gate.advice,
  };
}

export function defineGate<Judged extends Subject>(gate: Gate<Judged>): RunnableGate {
  return {
    judgedOn: gate.judgedOn,
    scope: gate.scope,
    canReadGivenPaths: gate.subjectAt !== undefined,
    run: (repository, selection) => runGate(gate, repository, selection),
  };
}

export function isGateCodeTouched(name: string, touchedPaths: readonly string[]): boolean {
  return touchedPaths.some((path) => {
    if (!path.startsWith(GATE_FOLDER) || path.endsWith(TEST_SUFFIX)) return false;
    return path === `${GATE_FOLDER}${name}${GATE_SUFFIX}` || !path.endsWith(GATE_SUFFIX);
  });
}

export function describeCount(name: string, report: GateReport): string {
  if (report.emptiness !== null) return `[${name}] 0 read, allowed: ${report.emptiness}`;
  const read =
    report.read === report.found
      ? `${report.found} read`
      : `${report.read} of ${report.found} read`;
  const holding = Math.max(0, report.read - report.refused - report.notJudged);
  const notJudged = report.notJudged === 0 ? '' : `, ${report.notJudged} not judged`;
  return `[${name}] ${read}, ${holding} hold${notJudged}`;
}

export function describeRefusals(name: string, report: GateReport): readonly string[] {
  if (report.refusals.length === 0) return [];
  return [
    ...report.refusals.map(({ at, kind, why }) =>
      kind === 'broken' ? `[${name}] ${at}: ${why}` : `[${name}] ${at}: UNREADABLE, ${why}`,
    ),
    `[${name}] ${report.advice}`,
  ];
}
