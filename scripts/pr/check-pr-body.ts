import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { LIMITS, validatePullRequest } from './pr-body.core';

const REPOSITORY = 'hugoleborso/borso.fr';
const HELP_FLAG = '--help';

type Arguments = Readonly<Partial<Record<'path' | 'title' | 'pr', string>>>;

function readArguments(): Arguments {
  try {
    const { values, positionals } = parseArgs({
      options: { title: { type: 'string' }, pr: { type: 'string' } },
      allowPositionals: true,
    });
    const isWellFormed =
      values.pr === undefined
        ? positionals.length === 1
        : /^\d+$/.test(values.pr) && positionals.length === 0;
    if (isWellFormed) return { ...values, path: positionals[0] };
    return {};
  } catch {
    return {};
  }
}

const LIMIT_LINES = [
  `title ${String(LIMITS.title)}, description ${String(LIMITS.description)}, flow nodes ${String(LIMITS.flowNodes)}`,
  `decisions ${String(LIMITS.decisionRows)} rows, cells ${String(LIMITS.decisionShortCell)} then ${String(LIMITS.decisionLongCell)}`,
  `before merge ${String(LIMITS.beforeMerge)}, validation ${String(LIMITS.evidenceItems)} items of ${String(LIMITS.evidenceTitle)} and ${String(LIMITS.evidenceBody)}`,
  `notable facts ${String(LIMITS.notableFact)}`,
  '',
  'Only letters and digits count. Punctuation, spaces, markup and link targets do not.',
  '',
];

if (process.argv.includes(HELP_FLAG)) {
  process.stdout.write(
    [
      'A pull request body is the one artefact a reviewer reads end to end, and nothing else',
      'checks it. This refuses a title or a body outside the budget below, and names each',
      'section that is over, so a draft is cut before it is posted and read back after.',
      '',
      ...LIMIT_LINES,
    ].join('\n'),
  );
  process.exit(0);
}

const { path, title, pr } = readArguments();

if (path === undefined && pr === undefined) {
  process.stderr.write(
    [
      "usage: pnpm exec tsx scripts/pr/check-pr-body.ts <body.md> --title '<title>'",
      '       pnpm exec tsx scripts/pr/check-pr-body.ts --pr <number>',
      '',
      'Checks the body file you post as it is, and its title. --pr checks what GitHub kept.',
      '',
      ...LIMIT_LINES,
    ].join('\n'),
  );
  process.exit(2);
}

function readPullRequest(number: string): { readonly title: string; readonly body: string } {
  const pullRequest: unknown = JSON.parse(
    execFileSync('gh', ['api', `repos/${REPOSITORY}/pulls/${number}`], { encoding: 'utf8' }),
  );
  const isObject = typeof pullRequest === 'object' && pullRequest !== null;
  return {
    title: isObject && 'title' in pullRequest ? String(pullRequest.title) : '',
    body: isObject && 'body' in pullRequest ? String(pullRequest.body ?? '') : '',
  };
}

const subject = path ?? `pull request #${String(pr)}`;
const posted =
  path === undefined
    ? readPullRequest(String(pr))
    : { title: title ?? null, body: readFileSync(path, 'utf8') };
const violations = validatePullRequest(posted.title, posted.body);

if (violations.length > 0) {
  for (const violation of violations) {
    process.stderr.write(`[pr-body] ${violation.where}: ${violation.problem}\n`);
  }
  process.stderr.write(`[pr-body] ${String(violations.length)} violation(s) in ${subject}\n`);
  process.exit(1);
}

process.stderr.write(`[pr-body] ${subject} is within every limit\n`);
