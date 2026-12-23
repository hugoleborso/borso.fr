/** @Feature sessions */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { hasChangeFailed } from '../../lib/change-set-aside.utils';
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
  readonly onAddSetlist: () => void;
  readonly onAttachSetlist: () => void;
}

// @FollowsBlueprint organism-query-owning
export function SessionSetlistPreviews({
  sessionId,
  setlists,
  outcome,
  isEmpty,
  onAddSetlist,
  onAttachSetlist,
}: SessionSetlistPreviewsProps): JSX.Element {
  const { t } = useTranslation();
  const unlinkSetlist = useUnlinkSetlistFromSession();
  const isAddShown = outcome === 'read' && !isEmpty;
  const hasUnlinkFailed = hasChangeFailed([unlinkSetlist]);
  return (
    <>
      {hasUnlinkFailed ? (
        <p className="m-0 text-meta text-danger" role="alert">
          {t('setlist.failure.detach')}
        </p>
      ) : null}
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
      {setlists.map((setlist) => (
        <SessionSetlistPreview
          key={setlist.id}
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
      ))}
      {isAddShown ? (
        <div>
          <Button variant="secondary" icon="plus" onClick={onAddSetlist}>
            {t('sessions.addSetlist')}
          </Button>
        </div>
      ) : null}
    </>
  );
}
