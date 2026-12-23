/** @Feature setlists */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../../components/molecules/ReadStatus';
import { Button } from '../../components/atoms/Button';
import { BottomActions } from '../../components/atoms/BottomActions';
import { FailureNotice } from '../../components/molecules/FailureNotice';
import { PageHeader } from '../../components/molecules/PageHeader';
import { CreateSetlistDialog } from '../../components/organisms/CreateSetlistDialog';
import { SetlistCatalogList } from '../../components/organisms/SetlistCatalogList';
import { useNavigateTo } from '../../lib/navigation.hook';
import { useSessionsList } from '../../lib/queries/sessions.queries';
import { useSetlistsList } from '../../lib/queries/setlists.queries';
import {
  buildSetlistIndexRows,
  type IndexSession,
  isPracticeSetlist,
} from '../../lib/setlist-index.core';

const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint route-list-page
export function SetlistsPage(): JSX.Element {
  const { t } = useTranslation();
  const navigateTo = useNavigateTo();
  const setlistsQuery = useSetlistsList();
  const sessionsQuery = useSessionsList();
  const [isCreating, setIsCreating] = useState(false);

  const rows = useMemo(
    () =>
      buildSetlistIndexRows<IndexSession>(
        (setlistsQuery.data?.setlists ?? NO_ROWS).filter(
          (setlist) =>
            !isPracticeSetlist(setlist.sessionIds, sessionsQuery.data?.sessions ?? NO_ROWS),
        ),
        sessionsQuery.data?.sessions ?? NO_ROWS,
      ),
    [setlistsQuery.data, sessionsQuery.data],
  );

  const outcome = selectReadOutcome([setlistsQuery, sessionsQuery]);
  const readError = setlistsQuery.error ?? sessionsQuery.error;
  const isListShown = outcome === 'read' || rows.length > 0;
  const isUnexplained = readError === null || outcome === 'loading';

  return (
    <section className="px-4 sm:px-9 py-4 sm:py-7 pb-20 max-w-[960px]">
      <PageHeader title={t('setlist.title')} />

      <FailureNotice readError={readError} className="mb-3" />
      {isUnexplained ? <ReadStatus outcome={outcome} /> : null}
      {isListShown ? (
        <SetlistCatalogList rows={rows} areSessionsRead={sessionsQuery.data !== undefined} />
      ) : null}

      {isCreating ? (
        <CreateSetlistDialog
          sessionId={null}
          suggestedName={t('setlist.create.defaultName', { index: rows.length + 1 })}
          onClose={() => setIsCreating(false)}
          onCreated={(setlistId) => navigateTo(`/setlists/${setlistId}`)}
        />
      ) : null}
      <BottomActions>
        <Button variant="primary" icon="plus" onClick={() => setIsCreating(true)}>
          {t('setlist.new')}
        </Button>
      </BottomActions>
    </section>
  );
}
