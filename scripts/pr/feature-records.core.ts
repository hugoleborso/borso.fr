// @FollowsBlueprint utils-pure-module
import { isCommentOnlyEdit } from '../hooks/checks/comment-only-change.core.ts';
import { isTestFile } from '../test-file.core.ts';
import { checkCoveringTests } from './covering-tests.core.ts';

export interface GitResult {
  readonly status: number;
  readonly stdout: string;
}

export type RunGit = (args: readonly string[]) => GitResult;

type IsCodeChange = (path: string) => boolean;

const API_FILE = /^apps\/[^/]+\/api\//u;
const SITE_FILE = /^apps\/[^/]+\/site\//u;
const MARKDOWN_FILE = /\.md$/u;
const SPEC =
  /^docs\/features\/(?:[^/]+\/[^/]+\/spec\/spec|meta\/lessons-from-pr-\d+\/inventory)\.md$/u;
export const TECHNICAL_REPORT =
  /^docs\/features\/[^/]+\/[^/]+\/validation\/technical-validation-[^/]+\.md$/u;
export const VISUAL_REPORT =
  /^docs\/features\/[^/]+\/[^/]+\/validation\/visual-validation-[^/]+\.md$/u;
const FEATURE_SPEC = /\/spec\/spec\.md$/u;
const FAILED_VERDICT = /^## Verdict: FAIL\b/mu;
const GRADED_APPS = /^- App: .*/mu;
const REVIEWED_LINE = /^- Reviewed: ([0-9a-f]+)/mu;
const DELETED = 'D';
const STATUS_WIDTH = 2;
const APPS_FOLDER = 'apps/';
const CROSS_APP_AREA = 'meta';
const LISTED_FILES = 3;
const RULE = '[feature-records]';

export function isFrontEndCode(path: string): boolean {
  return SITE_FILE.test(path) && !isTestFile(path) && !MARKDOWN_FILE.test(path);
}

export function selectAppCode(changed: readonly string[], isCodeChange: IsCodeChange): string[] {
  return changed.filter(
    (path) => (API_FILE.test(path) || isFrontEndCode(path)) && isCodeChange(path),
  );
}

function readFileAt(revision: string, path: string, run: RunGit): string | null {
  const shown = run(['show', `${revision}:${path}`]);
  return shown.status === 0 ? shown.stdout : null;
}

export function changesCode(base: string, head: string, run: RunGit): IsCodeChange {
  return (path) =>
    !isCommentOnlyEdit(path, readFileAt(base, path, run), readFileAt(head, path, run));
}

export function composeFirstFiles(files: readonly string[]): string {
  return files
    .slice(0, LISTED_FILES)
    .map((file) => `${file} `)
    .join('');
}

interface BranchChange {
  readonly changed: readonly string[];
  readonly kept: readonly string[];
}

function readBranchChange(mergeBase: string, head: string, run: RunGit): BranchChange {
  const rows = run(['diff', '--name-status', '--no-renames', mergeBase, head]).stdout.split('\n');
  return {
    changed: rows.map((row) => row.slice(STATUS_WIDTH)),
    kept: rows.filter((row) => !row.startsWith(DELETED)).map((row) => row.slice(STATUS_WIDTH)),
  };
}

function readStamp(report: string): string {
  return report.slice(report.lastIndexOf('/'));
}

function findNewest(reports: readonly string[]): string | undefined {
  return reports.toSorted((left, right) => readStamp(left).localeCompare(readStamp(right))).at(-1);
}

function isAboutApp(report: string, app: string): boolean {
  const graded = GRADED_APPS.exec(report);
  return graded === null || new RegExp(String.raw`(?<![\w/-])${app}(?![\w-])`).test(graded[0]);
}

function checkVerdicts(
  records: readonly string[],
  app: string,
  head: string,
  run: RunGit,
): string[] {
  const reports = records
    .filter((path) => TECHNICAL_REPORT.test(path) || VISUAL_REPORT.test(path))
    .map((path) => ({ path, text: String(readFileAt(head, path, run)) }))
    .filter(({ text }) => isAboutApp(text, app));
  const rounds = Map.groupBy(reports, ({ path }) => path.slice(0, path.indexOf('-validation-')));
  return [...rounds.values()].flatMap((round) => {
    const newest = findNewest(round.map(({ path }) => path));
    const isFailed = round.some(({ path, text }) => path === newest && FAILED_VERDICT.test(text));
    if (!isFailed) return [];
    return [
      `${RULE}   - a passing verdict. ${String(newest)} is the newest report of its kind on ${app} and says FAIL. Fix its FAIL rows, then run that validation again on them. A row that asks for the wrong thing is settled in the spec before the new run.`,
    ];
  });
}

function checkReviewedCommit(
  codeToReview: readonly string[],
  records: readonly string[],
  folder: string,
  head: string,
  run: RunGit,
): string[] {
  const reports = records.filter((path) => TECHNICAL_REPORT.test(path));
  const newest = findNewest(reports);
  if (newest === undefined) {
    return [
      `${RULE}   - a technical-validation report. Run /technical-validation with the spec path on the finished work. Its technical-validator agent writes ${folder}/validation/technical-validation-<timestamp>.md.`,
    ];
  }
  const reviewed = REVIEWED_LINE.exec(String(readFileAt(head, newest, run)));
  if (reviewed === null) {
    return [
      `${RULE}   - the commit ${newest} reviewed. It carries no "- Reviewed: <sha>" line, which the technical-validator agent writes. Run /technical-validation again.`,
    ];
  }
  const sha = String(reviewed[1]);
  if (run(['merge-base', '--is-ancestor', sha, head]).status === 0) {
    const isCodeChange = changesCode(sha, head, run);
    const unreviewed = codeToReview.filter(
      (path) => readFileAt(sha, path, run) !== readFileAt(head, path, run) && isCodeChange(path),
    );
    if (unreviewed.length === 0) return [];
    return [
      `${RULE}   - a review of the last changes. ${newest} reviewed ${sha}, and ${String(unreviewed.length)} file(s) changed since: ${composeFirstFiles(unreviewed)}. Run /technical-validation again. It reads only what changed.`,
    ];
  }
  return [
    `${RULE}   - a review of this branch. ${newest} reviewed ${sha}, which is not an ancestor of ${head}, so the branch was rewritten after the review or the report belongs to other work. Run /technical-validation again.`,
  ];
}

function checkApp(
  app: string,
  apiFiles: readonly string[],
  siteFiles: readonly string[],
  records: readonly string[],
  head: string,
  run: RunGit,
  isOpening: boolean,
): string[] {
  const folder = `docs/features/${app}/<slug>`;
  const missing = [
    ...(records.some((path) => SPEC.test(path))
      ? []
      : [
          `${RULE}   - a spec. Write ${folder}/spec/spec.md, by hand on a /route Tier 1 change or with /specification.`,
        ]),
    ...(isOpening
      ? records
          .filter((path) => FEATURE_SPEC.test(path))
          .flatMap((spec) => checkCoveringTests(spec, (path) => readFileAt(head, path, run)))
      : []),
    ...checkReviewedCommit(
      isOpening ? [...apiFiles, ...siteFiles] : [],
      records,
      folder,
      head,
      run,
    ),
    ...(siteFiles.length === 0 || records.some((path) => VISUAL_REPORT.test(path))
      ? []
      : [
          `${RULE}   - a visual-validation report. Run /visual-validation with the spec path once the work is finished. Its visual-validator agent writes ${folder}/validation/visual-validation-<timestamp>.md.`,
        ]),
    ...checkVerdicts(records, app, head, run),
  ];
  if (missing.length === 0) return [];
  return [
    `${RULE} apps/${app} changes ${String(apiFiles.length)} API file(s) and ${String(siteFiles.length)} site file(s), and this branch lacks, under docs/features/${app}/ or docs/features/${CROSS_APP_AREA}/:`,
    ...missing,
    `${RULE}   First files: ${composeFirstFiles([...apiFiles, ...siteFiles])}`,
  ];
}

export function checkFeatureRecords(
  base: string,
  head: string,
  run: RunGit,
  isOpening = false,
): string[] {
  const mergeBase = run(['merge-base', '--end-of-options', base, head]);
  if (mergeBase.status !== 0) {
    return [
      `${RULE} cannot find where ${head} left ${base}. Fetch the whole history of both, then run scripts/pr/check-feature-records.ts ${base} again.`,
    ];
  }
  const start = mergeBase.stdout.trim();
  const { changed, kept } = readBranchChange(start, head, run);
  const isCodeChange = changesCode(start, head, run);
  const codeFiles = selectAppCode(changed, isCodeChange);
  const siteFiles = codeFiles.filter(isFrontEndCode);
  const apiFiles = codeFiles.filter((path) => !isFrontEndCode(path));
  const apps = new Set(
    [...apiFiles, ...siteFiles].map((path) =>
      path.slice(APPS_FOLDER.length, path.indexOf('/', APPS_FOLDER.length)),
    ),
  );
  return [...apps].toSorted().flatMap((app) =>
    checkApp(
      app,
      apiFiles.filter((path) => path.startsWith(`${APPS_FOLDER}${app}/`)),
      siteFiles.filter((path) => path.startsWith(`${APPS_FOLDER}${app}/`)),
      kept.filter(
        (path) =>
          path.startsWith(`docs/features/${app}/`) ||
          path.startsWith(`docs/features/${CROSS_APP_AREA}/`),
      ),
      head,
      run,
      isOpening,
    ),
  );
}
