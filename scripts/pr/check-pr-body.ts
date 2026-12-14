import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { LIMITS, validatePullRequest } from './pr-body.core';

const args = process.argv.slice(2);
const TITLE_FLAG = '--title';
const PULL_REQUEST_FLAG = '--pr';
const REPOSITORY = 'hugoleborso/borso.fr';
const FLAG_PREFIX = '--';
const titleIndex = args.indexOf(TITLE_FLAG);
const title = titleIndex === -1 ? null : (args[titleIndex + 1] ?? null);
const pullRequestIndex = args.indexOf(PULL_REQUEST_FLAG);
const pullRequestNumber = pullRequestIndex === -1 ? undefined : args[pullRequestIndex + 1];
const flagValueIndexes = new Set(
  [pullRequestIndex, titleIndex].filter((index) => index !== -1).map((index) => index + 1),
);
const positional = args.filter(
  (argument, index) => !argument.startsWith(FLAG_PREFIX) && !flagValueIndexes.has(index),
);
const path = pullRequestIndex === -1 ? positional[0] : undefined;
const unknownFlag = args.find(
  (argument) =>
    argument.startsWith(FLAG_PREFIX) && argument !== TITLE_FLAG && argument !== PULL_REQUEST_FLAG,
);
const isPullRequestNumber = pullRequestNumber !== undefined && /^\d+$/.test(pullRequestNumber);

if (
  (path === undefined && !isPullRequestNumber) ||
  unknownFlag !== undefined ||
  (pullRequestIndex !== -1 && positional.length > 0)
) {
  process.stderr.write(
    [
      "usage: pnpm exec tsx scripts/pr/check-pr-body.ts <body.md> --title '<title>'",
      '       pnpm exec tsx scripts/pr/check-pr-body.ts --pr <number>',
      '',
      'Validates the body file you post, footer included, and the title you post',
      'it with, against the limits. The file is posted as it is: -F body=@<body.md>.',
      '--pr reads the title and body of an open pull request through `gh api`,',
      'so a posted body is checked as GitHub kept it, without retyping it.',
      '',
      `title ${String(LIMITS.title)}, description ${String(LIMITS.description)}, flow nodes ${String(LIMITS.flowNodes)}`,
      `decisions ${String(LIMITS.decisionRows)} rows, cells ${String(LIMITS.decisionShortCell)} then ${String(LIMITS.decisionLongCell)}`,
      `before merge ${String(LIMITS.beforeMerge)}, validation ${String(LIMITS.evidenceItems)} items of ${String(LIMITS.evidenceTitle)} and ${String(LIMITS.evidenceBody)}`,
      `notable facts ${String(LIMITS.notableFact)}`,
      '',
      'Only letters and digits count. Punctuation, spaces, markup and link targets do not.',
      '',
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

const subject = path ?? `pull request #${String(pullRequestNumber)}`;
const posted =
  path === undefined
    ? readPullRequest(String(pullRequestNumber))
    : { title, body: readFileSync(path, 'utf8') };
const violations = validatePullRequest(posted.title, posted.body);

if (violations.length > 0) {
  for (const violation of violations) {
    process.stderr.write(`[pr-body] ${violation.where}: ${violation.problem}\n`);
  }
  process.stderr.write(`[pr-body] ${String(violations.length)} violation(s) in ${subject}\n`);
  process.exit(1);
}

process.stderr.write(`[pr-body] ${subject} is within every limit\n`);
