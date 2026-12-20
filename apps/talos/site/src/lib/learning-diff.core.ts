import { type FileData, parseDiff } from 'react-diff-view';

const GIT_HEADER_PREFIX = 'diff --git ';
const FILE_HEADERS_PATTERN = /^--- (\S+)\n\+\+\+ (\S+)$/gm;
const FILE_HEADERS_WITH_GIT_LINE = `${GIT_HEADER_PREFIX}$2 $2\n--- $1\n+++ $2`;

// @FollowsBlueprint core-parse-untrusted
export function parseLearningDiff(diff: string): FileData[] | null {
  const withHeaders = diff.startsWith(GIT_HEADER_PREFIX)
    ? diff
    : diff.replaceAll(FILE_HEADERS_PATTERN, FILE_HEADERS_WITH_GIT_LINE);
  try {
    return parseDiff(withHeaders);
  } catch {
    return null;
  }
}
