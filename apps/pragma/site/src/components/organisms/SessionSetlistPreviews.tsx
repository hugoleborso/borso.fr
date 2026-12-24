/** @Feature sessions */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  readonly isLoading: boolean;
  readonly isEmpty: boolean;
  readonly onAttachSetlist: () => void;
}

// @FollowsBlueprint organism-query-owning
export function SessionSetlistPreviews({
  sessionId,
  setlists,
  isLoading,
  isEmpty,
  onAttachSetlist,
}: SessionSetlistPreviewsProps): JSX.Element {
  const { t } = useTranslation();
  const unlinkSetlist = useUnlinkSetlistFromSession();
  const [hasDetachFailed, setHasDetachFailed] = useState(false);
  const detach = (setlistId: string): void => {
    setHasDetachFailed(false);
    unlinkSetlist.mutateAsync({ setlistId, sessionId }).catch(() => setHasDetachFailed(true));
  };
  return (
    <>
      {hasDetachFailed ? (
        <p className="m-0 text-meta text-danger" role="alert">
          {t('setlist.failure.detach')}
        </p>
      ) : null}
      {isLoading ? (
        <p className="m-0 text-meta text-ink-soft italic">{t('common.loading')}</p>
      ) : null}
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
          className="m-0 flex list-none flex-col gap-5 p-0"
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
                    onSelect: () => detach(setlist.id),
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
