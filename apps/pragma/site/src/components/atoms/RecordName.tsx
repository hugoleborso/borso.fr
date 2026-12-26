import type { JSX, ReactNode } from 'react';
import { hasExtremeName } from '../../lib/title-size.utils';
import { composeClassName } from './class-name.utils';

export type KeptLines = 'one' | 'two' | 'three';

interface RecordNameProps {
  readonly name: string;
  readonly namesInSentence?: readonly string[];
  readonly keptLines?: KeptLines;
  readonly className?: string;
  readonly children?: ReactNode;
}

const EXTREME_LINES_CLASS = {
  one: 'max-sm:compact-screen:line-clamp-1',
  two: 'max-sm:compact-screen:line-clamp-2',
  three: 'max-sm:compact-screen:line-clamp-3',
} as const satisfies Readonly<Record<KeptLines, string>>;

// @FollowsBlueprint atom-plain
export function RecordName({
  name,
  namesInSentence = [name],
  keptLines = 'two',
  className,
  children,
}: RecordNameProps): JSX.Element {
  return (
    <span
      title={name}
      className={composeClassName(
        'block min-w-0 break-words',
        namesInSentence.some(hasExtremeName) && EXTREME_LINES_CLASS[keptLines],
        className,
      )}
    >
      {children ?? name}
    </span>
  );
}
