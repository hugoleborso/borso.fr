/** @Feature setlists */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import type { SetlistStatus } from '@domain/setlist-vote.core';
import type { SetlistSpotifyPlaylist } from '@domain/spotify-playlist.core';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { followSaving } from '../../lib/saving-follow-up.setup';
import { useNavigateTo } from '../../lib/navigation.hook';
import { useDeleteSetlist, useRenameSetlist } from '../../lib/queries/setlists.queries';
import { useExportSetlistToSpotify } from '../../lib/queries/setlist-spotify-playlist.queries';
import { useSpotifyConnection } from '../../lib/queries/spotify.queries';
import { useSetVoteStatus } from '../../lib/queries/voting.queries';
import { Button } from '../atoms/Button';
import { IconButton } from '../atoms/IconButton';
import { Input } from '../atoms/Input';
import { ConfirmDialog } from '../molecules/ConfirmDialog';
import { Menu } from '../molecules/Menu';
import { SpotifyPlaylistLink } from '../molecules/SpotifyPlaylistLink';
import type { PlaylistOutcome } from '../../routes/setlists/setlist-notice.core';
import { selectSetlistSpotifyEntry } from './setlist-spotify-entry.core';

interface SetlistHeaderActionsProps {
  readonly setlistId: string;
  readonly name: string;
  readonly displayedName: string;
  readonly status: SetlistStatus;
  readonly isConcert: boolean;
  readonly spotifyPlaylist: SetlistSpotifyPlaylist | null;
  readonly onCopyOrder: () => void;
  readonly onPlaylistSettled: (outcome: PlaylistOutcome) => void;
  readonly onDeleted: () => void;
}

const VOTE_LABEL_BY_STATUS = {
  voting: 'voting.enterVote',
  locked: 'voting.openVote',
} as const satisfies Readonly<Record<SetlistStatus, string>>;

export function SetlistHeaderActions({
  setlistId,
  name,
  displayedName,
  status,
  isConcert,
  spotifyPlaylist,
  onCopyOrder,
  onPlaylistSettled,
  onDeleted,
}: SetlistHeaderActionsProps): JSX.Element {
  const { t } = useTranslation();
  const navigateTo = useNavigateTo();
  const renameSetlist = useRenameSetlist();
  const deleteSetlist = useDeleteSetlist();
  const setVoteStatus = useSetVoteStatus(setlistId);
  const goToVote = (): void => navigateTo(`/setlists/${setlistId}/vote`);
  const voteActionByStatus = {
    voting: goToVote,
    locked: () =>
      followSaving(
        setVoteStatus.mutateAsync({ status: 'voting', targetSongCount: null, seen: 'as-shown' }),
        {
          onSaved: goToVote,
          onError: () => undefined,
        },
      ),
  } as const satisfies Readonly<Record<SetlistStatus, () => void>>;
  const [draftName, setDraftName] = useState<string | null>(null);
  const [nameSeen, setNameSeen] = useState(name);
  const [isConfirmingDeletion, setIsConfirmingDeletion] = useState(false);

  const connection = useSpotifyConnection();
  const exportToSpotify = useExportSetlistToSpotify();
  const isExporting = useIsSending(exportToSpotify.sends, { setlistId });
  const spotifyEntry = selectSetlistSpotifyEntry({
    connection: connection.data,
    playlist: spotifyPlaylist,
    isExporting,
  });
  const exportPlaylist = (): void =>
    exportToSpotify.mutate(
      { setlistId, untitledName: t('setlist.untitled') },
      {
        onSuccess: () => onPlaylistSettled({ kind: 'exported' }),
        onError: (error) => onPlaylistSettled({ kind: 'refused', error }),
      },
    );
  const spotifyMenuItem = {
    label: t(spotifyEntry.labelKey),
    icon: 'music',
    brand: 'spotify',
    tone: 'default',
    ...(spotifyEntry.canExport
      ? { needsNetwork: true, onSelect: exportPlaylist }
      : { hint: spotifyEntry.hintKey === null ? null : t(spotifyEntry.hintKey) }),
  } as const;

  const saveName = (): void => {
    if (draftName === null) return;
    const typedName = draftName.trim();
    const isRenamed = typedName !== nameSeen;
    if (isRenamed) renameSetlist.mutate({ setlistId, name: typedName, nameSeen });
    setDraftName(null);
  };

  const confirmDeletion = (): void => {
    setIsConfirmingDeletion(false);
    followSaving(deleteSetlist.mutateAsync({ setlistId }), {
      onSaved: onDeleted,
      onError: () => undefined,
      asker: 'page',
    });
  };

  return (
    <>
      {draftName === null ? (
        <>
          {spotifyPlaylist === null ? null : (
            <SpotifyPlaylistLink playlistId={spotifyPlaylist.id} />
          )}
          <Menu
            label={t('setlist.moreActions')}
            items={[
              {
                label: t('scene.title'),
                icon: 'play',
                tone: 'default',
                onSelect: () => navigateTo(`/setlists/${setlistId}/scene`),
              },
              {
                label: t(VOTE_LABEL_BY_STATUS[status]),
                icon: 'vote',
                tone: 'default',
                onSelect: voteActionByStatus[status],
              },
              ...(isConcert
                ? [
                    {
                      label: t('audience.panelTitle'),
                      icon: 'audience',
                      tone: 'default',
                      onSelect: () => navigateTo(`/setlists/${setlistId}/audience`),
                    } as const,
                  ]
                : []),
              {
                label: t('setlist.copyOrder'),
                icon: 'copy',
                tone: 'default',
                onSelect: onCopyOrder,
              },
              spotifyMenuItem,
              {
                label: t('setlist.rename.label'),
                icon: 'edit',
                tone: 'default',
                onSelect: () => {
                  setNameSeen(name);
                  setDraftName(name);
                },
              },
              {
                label: t('setlist.delete.button'),
                icon: 'trash',
                tone: 'danger',
                onSelect: () => setIsConfirmingDeletion(true),
              },
            ]}
          />
        </>
      ) : (
        <div className="flex flex-1 items-center gap-2 min-w-0">
          <Input
            type="text"
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            aria-label={t('setlist.rename.label')}
            className="flex-1 min-w-0"
          />
          <Button icon="check" variant="secondary" onClick={saveName}>
            {t('setlist.rename.save')}
          </Button>
          <IconButton icon="close" label={t('common.cancel')} onClick={() => setDraftName(null)} />
        </div>
      )}

      {isConfirmingDeletion ? (
        <ConfirmDialog
          question={t('setlist.delete.confirm', { name: displayedName })}
          confirmLabel={t('setlist.delete.button')}
          onConfirm={confirmDeletion}
          onCancel={() => setIsConfirmingDeletion(false)}
        />
      ) : null}
    </>
  );
}
