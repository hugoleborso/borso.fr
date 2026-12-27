/** @Feature sessions */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import {
  type SetlistSummary,
  useUnlinkSetlistFromSession,
} from '../../lib/queries/setlists.queries';
import { Button } from '../atoms/Button';
import { EmptyState } from '../molecules/EmptyState';
import { SessionSetlistPreview } from './SessionSetlistPreview';

export interface SessionSetlistPreviewsProps {
  readonly sessionId: string;
  readonly setlists: readonly SetlistSummary[];
  readonly outcome: ReadOutcome;
  readonly isEmpty: boolean;
  readonly onAttachSetlist: () => void;
}

// @FollowsBlueprint organism-query-owning
export function SessionSetlistPreviews({
  sessionId,
  setlists,
  outcome,
  isEmpty,
  onAttachSetlist,
}: SessionSetlistPreviewsProps): JSX.Element {
  const { t } = useTranslation();
  const unlinkSetlist = useUnlinkSetlistFromSession();
  return (
    <>
      <ReadStatus outcome={outcome} />
      {isEmpty ? (
        <EmptyState
          icon="setlist"
          action={
            <Button variant="secondary" icon="link" onClick={onAttachSetlist}>
              {t('setlist.attach.button')}
            </Button>
          }
        >
          {t('sessions.noSetlists')}
        </EmptyState>
      ) : null}
      {setlists.length === 0 ? null : (
        <ul
          aria-label={t('sessions.view.setlist')}
          // eslint-disable-next-line borso/no-vertical-scroll-container -- the setlists are one list of like rows, the only thing that scrolls on this screen
          className="relative m-0 flex min-h-15 list-none flex-col gap-5 overflow-y-auto overscroll-contain cramped-room:overscroll-auto p-0"
        >
          {setlists.map((setlist) => (
            <li key={setlist.id}>
              <SessionSetlistPreview
                setlistId={setlist.id}
                setlistName={setlist.name}
                menuItems={[
                  {
                    label: t('setlist.detach.button'),
                    icon: 'unlink',
                    tone: 'default',
                    onSelect: () => unlinkSetlist.mutate({ setlistId: setlist.id, sessionId }),
                  },
                ]}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
