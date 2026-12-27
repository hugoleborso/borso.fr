import type { JSX, ReactNode } from 'react';
import { hasExtremeName } from '../../lib/title-size.utils';
import { composeClassName } from './class-name.utils';

export type KeptLines = 'one' | 'two' | 'three';

interface RecordNameProps {
  readonly name: string;
  readonly namesInSentence?: readonly string[];
  readonly keptLines?: KeptLines;
  readonly isInList?: boolean;
  readonly className?: string;
  readonly children?: ReactNode;
}

const EXTREME_LINES_CLASS = {
  one: 'line-clamp-1',
  two: 'line-clamp-2',
  three: 'line-clamp-3',
} as const satisfies Readonly<Record<KeptLines, string>>;
const EXTREME_LINES_CLASS_OUTSIDE_A_LIST = {
  one: 'compact-screen:line-clamp-1 max-sm:compact-screen:line-clamp-1',
  two: 'compact-screen:line-clamp-2 max-sm:compact-screen:line-clamp-2',
  three: 'compact-screen:line-clamp-3 max-sm:compact-screen:line-clamp-3',
} as const satisfies Readonly<Record<KeptLines, string>>;

// @FollowsBlueprint atom-plain
export function RecordName({
  name,
  namesInSentence = [name],
  keptLines = 'two',
  isInList = true,
  className,
  children,
}: RecordNameProps): JSX.Element {
  const extremeLinesClass = isInList ? EXTREME_LINES_CLASS : EXTREME_LINES_CLASS_OUTSIDE_A_LIST;
  return (
    <span
      title={name}
      className={composeClassName(
        'block min-w-0 break-words',
        className,
        namesInSentence.some(hasExtremeName) && extremeLinesClass[keptLines],
      )}
    >
      {children ?? name}
    </span>
  );
}
