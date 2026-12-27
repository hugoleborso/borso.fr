/** @Feature home */

import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon';
import { RecordName } from '../atoms/RecordName';
import { HeldInstrumentGlyphs } from '../molecules/HeldInstrumentGlyphs';
import type { HeldInstrumentEntryRow } from '../../routes/home/home.core';

export interface HeldInstrumentListProps {
  readonly label: string;
  readonly rows: readonly HeldInstrumentEntryRow[];
  readonly path: string;
}

// @FollowsBlueprint organism-presentational
export function HeldInstrumentList({ label, rows, path }: HeldInstrumentListProps): JSX.Element {
  return (
    <ul
      aria-label={label}
      // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the tab, the songs the member plays, on a page that does not scroll
      className="relative m-0 flex min-h-11 list-none flex-col overflow-y-auto overscroll-contain cramped-room:overscroll-auto divide-y divide-rule rounded-md bg-leaf p-0 shadow-leaf"
    >
      {rows.map((row) => (
        <li key={row.entryId}>
          <Link
            to={path}
            className="flex min-h-11 items-center gap-3 px-4 py-2.5 text-body text-ink no-underline hover:bg-hover"
          >
            <RecordName name={row.songTitle} keptLines="one" className="flex-1" />
            <HeldInstrumentGlyphs instruments={row.instruments} size="sm" />
            <Icon name="chevR" className="shrink-0 text-ink-faint" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
