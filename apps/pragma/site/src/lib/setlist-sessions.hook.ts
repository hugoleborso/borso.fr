/** @Feature setlists */

import { useMemo } from 'react';
import { useSessionsList } from './queries/sessions.queries';
import { useSetlistsList } from './queries/setlists.queries';
import { buildSetlistIndexRows, type IndexSession } from './setlist-index.core';

const NO_ROWS: readonly never[] = [];

export function useSetlistSessions(setlistId: string): readonly IndexSession[] | undefined {
  const setlistsQuery = useSetlistsList();
  const sessionsQuery = useSessionsList();
  return useMemo(() => {
    if (setlistsQuery.data === undefined || sessionsQuery.data === undefined) return undefined;
    const row = buildSetlistIndexRows<IndexSession>(
      setlistsQuery.data.setlists,
      sessionsQuery.data.sessions,
    ).find((candidate) => candidate.id === setlistId);
    return row?.sessions ?? NO_ROWS;
  }, [setlistsQuery.data, sessionsQuery.data, setlistId]);
}
