import type { JSX } from 'react';
import { isExtremeName } from '../../lib/title-size.utils';
import { composeClassName } from './class-name.utils';
import { RecordName } from './RecordName';

interface RecordNameWithFactProps {
  readonly name: string;
  readonly fact: string;
  readonly className?: string;
}

const FACT_SEPARATOR = ' · ';

// @FollowsBlueprint atom-plain
export function RecordNameWithFact({
  name,
  fact,
  className,
}: RecordNameWithFactProps): JSX.Element {
  return (
    <span
      className={composeClassName(
        'block min-w-0',
        isExtremeName(name) && 'low-phone:flex sm:flex',
        className,
      )}
    >
      <RecordName name={name} keptLines="one" className="inline" />
      <span className="low-phone:shrink-0 low-phone:whitespace-pre sm:shrink-0 sm:whitespace-pre">
        {FACT_SEPARATOR}
        {fact}
      </span>
    </span>
  );
}
