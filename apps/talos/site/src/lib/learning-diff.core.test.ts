import { describe, expect, it } from 'vitest';
import { parseLearningDiff } from './learning-diff.core';

function summarize(diff: string) {
  return parseLearningDiff(diff)?.map((file) => ({
    type: file.type,
    path: file.newPath,
    hunks: file.hunks.length,
  }));
}

describe('parseLearningDiff', () => {
  it('reads a unified diff without its git line, keeping each file path', () => {
    expect(
      summarize(
        '--- a/x.md\n+++ b/x.md\n@@ -1 +1 @@\n-a\n+b\n--- a/y.md\n+++ b/y.md\n@@ -1 +1 @@\n-c\n+d\n',
      ),
    ).toEqual([
      { type: 'modify', path: 'x.md', hunks: 1 },
      { type: 'modify', path: 'y.md', hunks: 1 },
    ]);
  });

  it('reads a new file and a diff that already has its git line', () => {
    expect(summarize('--- /dev/null\n+++ b/ex/relance.md\n@@ -0,0 +1 @@\n+Salut\n')).toEqual([
      { type: 'add', path: 'ex/relance.md', hunks: 1 },
    ]);
    expect(
      summarize('diff --git a/x.md b/x.md\n--- a/x.md\n+++ b/x.md\n@@ -1 +1 @@\n-a\n+b\n'),
    ).toEqual([{ type: 'modify', path: 'x.md', hunks: 1 }]);
  });

  it('gives nothing for text without a hunk, or that the parser refuses', () => {
    expect(parseLearningDiff('-debut = 2025\n+debut = 2026')).toBeNull();
    expect(parseLearningDiff('@@ -1 +1 @@\n-a\n+b')).toBeNull();
  });
});
