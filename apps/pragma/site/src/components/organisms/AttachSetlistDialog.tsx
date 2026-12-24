/** @Feature setlists */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type SetlistSummary,
  useLinkSetlistToSession,
  useSetlistsList,
} from '../../lib/queries/setlists.queries';
import { selectSetlistsNotOnSession } from '../../lib/queries/setlists.utils';
import { useSessionsList } from '../../lib/queries/sessions.queries';
import { isPracticeSetlist } from '../../lib/setlist-index.core';
import { selectSetlistDisplayName } from '../../lib/setlist-name.utils';
import { Icon } from '../atoms/Icon';
import { ScrollList } from '../atoms/ScrollList';
import { ListRow } from '../molecules/ListRow';
import { Sheet } from '../molecules/Sheet';

interface AttachSetlistDialogProps {
  readonly sessionId: string;
  readonly onClose: () => void;
  readonly onCreateNew: (() => void) | null;
}

export function AttachSetlistDialog({
  sessionId,
  onClose,
  onCreateNew,
}: AttachSetlistDialogProps): JSX.Element {
  const { t } = useTranslation();
  const setlistsQuery = useSetlistsList();
  const linkSetlist = useLinkSetlistToSession();
  const [hasFailed, setHasFailed] = useState(false);

  const sessionsQuery = useSessionsList();
  const candidates = useMemo(
    () =>
      selectSetlistsNotOnSession(setlistsQuery.data?.setlists ?? [], sessionId).filter(
        (setlist) => !isPracticeSetlist(setlist.sessionIds, sessionsQuery.data?.sessions ?? []),
      ),
    [setlistsQuery.data, sessionsQuery.data, sessionId],
  );

  const attach = (setlist: SetlistSummary): void => {
    setHasFailed(false);
    linkSetlist.mutate(
      { setlist, sessionId },
      { onSuccess: () => onClose(), onError: () => setHasFailed(true) },
    );
  };

  const titleKey = onCreateNew === null ? 'setlist.attach.title' : 'setlist.attach.chooseTitle';

  return (
    <Sheet
      title={t(titleKey)}
      label={t(titleKey)}
      isDismissible={false}
      onClose={onClose}
      subheader={
        onCreateNew === null && !hasFailed ? undefined : (
          <div className="flex flex-col gap-2">
            {onCreateNew === null ? null : (
              <ListRow
                onClick={onCreateNew}
                leading={<Icon name="plus" className="text-accent" />}
                className="rounded-md px-3 py-2.5 hover:bg-hover"
              >
                <span className="min-w-0 flex-1 break-words font-medium text-ink">
                  {t('setlist.attach.newForSession')}
                </span>
              </ListRow>
            )}
            {hasFailed ? (
              <p className="text-meta text-danger" role="alert">
                {t('setlist.failure.attach')}
              </p>
            ) : null}
          </div>
        )
      }
    >
      {setlistsQuery.isLoading ? (
        <p className="text-meta text-ink-soft">{t('common.loading')}</p>
      ) : null}
      {!setlistsQuery.isLoading && candidates.length === 0 ? (
        <p className="text-meta text-ink-soft">{t('setlist.attach.empty')}</p>
      ) : null}
      <ScrollList className="flex flex-col gap-2">
        {candidates.map((setlist) => (
          <li key={setlist.id}>
            <ListRow
              onClick={() => attach(setlist)}
              disabled={linkSetlist.isPending}
              leading={<Icon name="setlist" className="text-ink-soft" />}
              className="rounded-md px-3 py-2.5 hover:bg-hover disabled:opacity-60"
            >
              <span className="min-w-0 flex-1 break-words text-ink">
                {selectSetlistDisplayName(setlist.name, t('setlist.untitled'))}
              </span>
              <span className="text-meta text-ink-soft">
                {t('setlist.songCount', { count: setlist.songCount })}
              </span>
            </ListRow>
          </li>
        ))}
      </ScrollList>
    </Sheet>
  );
}
