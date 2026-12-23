/** @Feature setlists */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { unlessSetAside } from '../../lib/change-set-aside.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { followSaving } from '../../lib/outbox-saving.setup';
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
    followSaving(linkSetlist.mutateAsync({ setlist, sessionId }), {
      onSaved: onClose,
      onError: unlessSetAside(() => setHasFailed(true)),
    });
  };

  const titleKey = onCreateNew === null ? 'setlist.attach.title' : 'setlist.attach.chooseTitle';

  return (
    <Sheet title={t(titleKey)} label={t(titleKey)} isDismissible={false} onClose={onClose}>
      <div className="flex flex-col gap-2">
        {onCreateNew === null ? null : (
          <ListRow
            onClick={onCreateNew}
            leading={<Icon name="plus" className="text-accent" />}
            className="rounded-md px-3 py-2.5 hover:bg-hover"
          >
            <span className="min-w-0 flex-1 truncate font-medium text-ink">
              {t('setlist.attach.newForSession')}
            </span>
          </ListRow>
        )}
        <ReadStatus outcome={selectReadOutcome([setlistsQuery])}>
          {candidates.length === 0 ? (
            <p className="text-meta text-ink-soft">{t('setlist.attach.empty')}</p>
          ) : null}
        </ReadStatus>
        {candidates.map((setlist) => (
          <ListRow
            key={setlist.id}
            onClick={() => attach(setlist)}
            disabled={linkSetlist.isPending}
            leading={<Icon name="setlist" className="text-ink-soft" />}
            className="rounded-md px-3 py-2.5 hover:bg-hover disabled:opacity-60"
          >
            <span className="min-w-0 flex-1 truncate text-ink">
              {selectSetlistDisplayName(setlist.name, t('setlist.untitled'))}
            </span>
            <span className="text-meta text-ink-soft">
              {t('setlist.songCount', { count: setlist.songCount })}
            </span>
          </ListRow>
        ))}
        {hasFailed ? (
          <p className="text-meta text-danger" role="alert">
            {t('setlist.failure.attach')}
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}
