/** @Feature setlists */

import { WaitOfRow } from '@borso/shared/query-cache/row-mutation';
import type { JSX } from 'react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { followSaving } from '../../lib/saving-follow-up.setup';
import {
  type SetlistSummary,
  useLinkSetlistToSession,
  useSetlistsList,
} from '../../lib/queries/setlists.queries';
import { selectSetlistsNotOnSession } from '../../lib/queries/setlists.utils';
import { useSessionsList } from '../../lib/queries/sessions.queries';
import { isPracticeSetlist } from '../../lib/setlist-index.core';
import { selectSetlistDisplayName } from '@domain/setlist-name.core';
import { Icon } from '../atoms/Icon';
import { RecordName } from '../atoms/RecordName';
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

  const sessionsQuery = useSessionsList();
  const candidates = useMemo(
    () =>
      selectSetlistsNotOnSession(setlistsQuery.data?.setlists ?? [], sessionId).filter(
        (setlist) => !isPracticeSetlist(setlist.sessionIds, sessionsQuery.data?.sessions ?? []),
      ),
    [setlistsQuery.data, sessionsQuery.data, sessionId],
  );

  const attach = (setlist: SetlistSummary): void => {
    followSaving(linkSetlist.mutateAsync({ setlistId: setlist.id, sessionId }), {
      onSaved: onClose,
      onError: () => undefined,
    });
  };

  const titleKey = onCreateNew === null ? 'setlist.attach.title' : 'setlist.attach.chooseTitle';

  return (
    <Sheet
      title={t(titleKey)}
      label={t(titleKey)}
      isDismissible={false}
      onClose={onClose}
      subheader={
        onCreateNew === null ? undefined : (
          <ListRow
            onClick={onCreateNew}
            leading={<Icon name="plus" className="text-accent" />}
            className="rounded-md px-3 py-2.5 hover:bg-hover"
          >
            <span className="min-w-0 flex-1 break-words font-medium text-ink">
              {t('setlist.attach.newForSession')}
            </span>
          </ListRow>
        )
      }
    >
      <ReadStatus outcome={selectReadOutcome([setlistsQuery, sessionsQuery])}>
        {candidates.length === 0 ? (
          <p className="text-meta text-ink-soft">{t('setlist.attach.empty')}</p>
        ) : null}
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {candidates.map((setlist) => (
            <li key={setlist.id}>
              <WaitOfRow sends={linkSetlist.sends} row={{ setlistId: setlist.id, sessionId }}>
                {(isLinking) => (
                  <ListRow
                    onClick={() => attach(setlist)}
                    disabled={isLinking}
                    leading={<Icon name="setlist" className="text-ink-soft" />}
                    className="rounded-md px-3 py-2.5 hover:bg-hover disabled:opacity-60"
                  >
                    <RecordName
                      name={selectSetlistDisplayName(setlist.name, t('setlist.untitled'))}
                      className="flex-1 text-ink"
                    />
                    <span className="text-meta text-ink-soft">
                      {t('setlist.songCount', { count: setlist.songCount })}
                    </span>
                  </ListRow>
                )}
              </WaitOfRow>
            </li>
          ))}
        </ul>
      </ReadStatus>
    </Sheet>
  );
}
