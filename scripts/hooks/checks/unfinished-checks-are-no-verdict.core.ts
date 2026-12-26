// @FollowsBlueprint utils-pure-module
import { type Check, PASS, isRecord } from '../check.core.ts';

const CHECK_RUNS_READ = /\bgh\s+api\s(?:'[^']*'|"[^"]*"|[^|;&'"])*["']?[^|;&'"]*\/check-runs\b/u;

interface ChecksPage {
  readonly runs: readonly unknown[];
  readonly total: number;
}

function parseChecksPage(response: unknown): ChecksPage | null {
  const text = isRecord(response) ? response['stdout'] : response;
  try {
    const parsed: unknown = JSON.parse(String(text));
    if (!isRecord(parsed) || !Array.isArray(parsed['check_runs'])) return null;
    return { runs: parsed['check_runs'], total: Number(parsed['total_count'] ?? 0) };
  } catch {
    return null;
  }
}

export const unfinishedChecksAreNoVerdict: Check = {
  name: 'unfinished-checks-are-no-verdict',
  tools: /^Bash$/u,
  run: (input) => {
    if (!CHECK_RUNS_READ.test(String(input.tool_input?.['command']))) return PASS;
    const page = parseChecksPage(input.tool_response);
    if (page === null) return PASS;
    const running = page.runs
      .filter(isRecord)
      .filter((run) => run['status'] !== 'completed')
      .map((run) => String(run['name']))
      .join(', ');
    const isPagePartial = page.runs.length < page.total;
    if (running === '' && !isPagePartial) return PASS;
    const lines = ['[unfinished-checks] this read of the check runs is not a verdict yet.'];
    if (running !== '') {
      lines.push(`Still running: ${running}. CI is not green until every run has completed;
say which are still going rather than calling the rest green.`);
    }
    if (isPagePartial) {
      lines.push(`This page shows ${page.runs.length} of ${page.total} runs. Read the rest (per_page up to 100, or the
next page) before saying anything about all of them.`);
    }
    return { kind: 'context', text: lines.join('\n') };
  },
};
