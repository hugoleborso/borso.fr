import type { JSX, ReactNode } from 'react';
import { isExtremeName } from '../../lib/title-size.utils';
import { composeClassName } from './class-name.utils';

export type LowPhoneLines = 'one' | 'two' | 'three';

interface RecordNameProps {
  readonly name: string;
  readonly lowPhoneLines?: LowPhoneLines;
  readonly className?: string;
  readonly children?: ReactNode;
}

const LINES_CLASS = {
  one: 'low-phone:line-clamp-1',
  two: 'low-phone:line-clamp-2',
  three: 'low-phone:line-clamp-3',
} as const satisfies Readonly<Record<LowPhoneLines, string>>;

const EXTREME_LINES_CLASS = {
  one: 'max-sm:compact-screen:line-clamp-1',
  two: 'max-sm:compact-screen:line-clamp-2',
  three: 'max-sm:compact-screen:line-clamp-3',
} as const satisfies Readonly<Record<LowPhoneLines, string>>;

// @FollowsBlueprint atom-plain
export function RecordName({
  name,
  lowPhoneLines = 'two',
  className,
  children,
}: RecordNameProps): JSX.Element {
  return (
    <span
      title={name}
      className={composeClassName(
        'block min-w-0 break-words',
        LINES_CLASS[lowPhoneLines],
        isExtremeName(name) && EXTREME_LINES_CLASS[lowPhoneLines],
        className,
      )}
    >
      {children ?? name}
    </span>
  );
}
