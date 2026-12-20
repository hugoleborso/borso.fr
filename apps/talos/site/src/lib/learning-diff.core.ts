import { type FileData, parseDiff } from 'react-diff-view';

const HUNK_HEADER_PATTERN = /^@@ /m;
const GIT_HEADER_PREFIX = 'diff --git ';
const FILE_HEADERS_PATTERN = /^--- (\S+)\n\+\+\+ (\S+)$/gm;
const NO_FILE = '/dev/null';

function addGitHeaders(diff: string): string {
  return diff.replaceAll(FILE_HEADERS_PATTERN, (_headers, oldPath: string, newPath: string) => {
    const before = oldPath === NO_FILE ? newPath.replace(/^b\//, 'a/') : oldPath;
    return `${GIT_HEADER_PREFIX}${before} ${newPath}\n--- ${oldPath}\n+++ ${newPath}`;
  });
}

// @FollowsBlueprint core-parse-untrusted
export function parseLearningDiff(diff: string): FileData[] | null {
  if (!HUNK_HEADER_PATTERN.test(diff)) return null;
  const withHeaders = diff.startsWith(GIT_HEADER_PREFIX) ? diff : addGitHeaders(diff);
  try {
    return parseDiff(withHeaders);
  } catch {
    return null;
  }
}
