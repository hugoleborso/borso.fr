import type { JSX } from 'react';
import { Diff, Hunk } from 'react-diff-view';
import { parseLearningDiff } from '../../lib/learning-diff.core';

export interface LearningDiffProps {
  readonly diff: string;
}

const RAW_CLASS_NAME =
  'm-0 p-3 rounded-sm border border-line bg-surface-raised font-mono text-mono-sm text-ink whitespace-pre-wrap break-all';

// @FollowsBlueprint atom-plain
export function LearningDiff({ diff }: LearningDiffProps): JSX.Element {
  const files = parseLearningDiff(diff);
  if (files === null) return <pre className={RAW_CLASS_NAME}>{diff}</pre>;
  return (
    <div className="flex flex-col gap-2 rounded-sm border border-line bg-surface-raised overflow-hidden text-mono-sm [--diff-background-color:transparent] [--diff-text-color:var(--color-ink)] [--diff-font-family:var(--font-mono)] [--diff-code-insert-background-color:var(--color-success-soft)] [--diff-code-delete-background-color:var(--color-danger-soft)] [--diff-code-insert-edit-background-color:var(--color-success-soft)] [--diff-code-delete-edit-background-color:var(--color-danger-soft)]">
      {files.map((file) => (
        <section key={`${file.oldRevision}-${file.newPath}`}>
          <p className="m-0 px-3 pt-2 font-mono text-caption text-ink-muted break-all">
            {file.newPath}
          </p>
          <Diff viewType="unified" diffType={file.type} hunks={file.hunks} gutterType="none">
            {(hunks) => hunks.map((hunk) => <Hunk key={hunk.content} hunk={hunk} />)}
          </Diff>
        </section>
      ))}
    </div>
  );
}
