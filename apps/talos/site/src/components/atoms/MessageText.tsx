import type { JSX } from 'react';
import { composeClassName } from './class-name.utils';

export interface MessageTextProps {
  readonly look?: 'prose' | 'code';
  readonly children: string;
}

const LOOK_CLASS_NAME = {
  prose: 'font-sans text-prose in-data-text-viewer:text-reading',
  code: 'font-mono text-mono',
} as const;

// @FollowsBlueprint atom-plain
export function MessageText({ look = 'prose', children }: MessageTextProps): JSX.Element {
  return (
    <pre
      className={composeClassName(
        'm-0 whitespace-pre-wrap wrap-anywhere text-ink',
        LOOK_CLASS_NAME[look],
      )}
    >
      {children}
    </pre>
  );
}
