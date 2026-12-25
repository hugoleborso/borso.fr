/** @Feature setlists */

import type { JSX } from 'react';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router-dom';
import { useSetlistsBySession } from '../../lib/queries/setlists.queries';

export function SessionSetlistRedirectPage(): JSX.Element {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { t } = useTranslation();
  const setlistsQuery = useSetlistsBySession(sessionId ?? '', sessionId !== undefined);

  if (sessionId === undefined) return <Navigate to="/setlists" replace />;
  if (selectReadOutcome([setlistsQuery]) === 'loading') {
    return (
      <p className="px-4 sm:px-9 py-4 sm:py-7 italic text-ink-soft text-meta">
        {t('common.loading')}
      </p>
    );
  }

  const first = setlistsQuery.data?.setlists[0];
  if (first === undefined) return <Navigate to={`/sessions/${sessionId}`} replace />;
  return <Navigate to={`/setlists/${first.id}`} replace />;
}
