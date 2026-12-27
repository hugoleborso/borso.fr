/** @Feature songs */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { sayWhenGone } from '../../lib/missing-record.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { lockFormDuring, whenSaved } from '../../lib/saving-follow-up.setup';
import { useReturnTo } from '../../components/molecules/step-back.hook';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { useNavigateTo } from '../../lib/navigation.hook';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import { useMembersList } from '../../lib/queries/members.queries';
import {
  useCreateSong,
  useDeleteSong,
  useSong,
  useUpdateSong,
} from '../../lib/queries/songs.queries';
import { selectTakenTrack, type TakenDeezerTrack } from '../../lib/queries/song-save-refusal.core';
import { SongEditForm } from '../../components/organisms/SongEditForm';
import {
  BLANK_SONG_DRAFT,
  describeSongChange,
  payloadFromDraft,
  type SongDraftState,
  singleSongSchema,
  songFromApi,
} from './song-draft.core';
import {
  readSongEditSection,
  SONG_EDIT_SECTION_PARAM,
  type SongEditSection,
} from './song-edit-page.core';
import { useNewRecordId } from '../../components/molecules/new-record-id.hook';

const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint route-detail-page
export function SongEditPage(): JSX.Element {
  const { t } = useTranslation();
  const { songId } = useParams<{ songId: string }>();
  const navigateTo = useNavigateTo();
  const returnTo = useReturnTo();
  const [searchParams, setSearchParams] = useSearchParams();
  const prefilledTitle = searchParams.get('title') ?? '';
  const isNew = songId === undefined || songId === 'new';
  const songQuery = useSong(songId ?? '');
  const listedSong = songQuery.data?.song;
  const [openedSong, setOpenedSong] = useState(listedSong);
  const isNewlyListed = listedSong !== undefined && listedSong.id !== openedSong?.id;
  if (isNewlyListed) setOpenedSong(listedSong);
  const editedSong = listedSong ?? (openedSong?.id === songId ? openedSong : undefined);
  const createSong = useCreateSong();
  const { id: newSongId } = useNewRecordId();
  const updateSong = useUpdateSong();
  const deleteSong = useDeleteSong();
  const [takenTrack, setTakenTrack] = useState<TakenDeezerTrack | null>(null);
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const membersQuery = useMembersList();
  const instrumentsQuery = useInstrumentsList();
  const section = readSongEditSection(searchParams.get(SONG_EDIT_SECTION_PARAM));
  const lineupMembers = useMemo(
    () =>
      // eslint-disable-next-line borso/no-default-on-unread-data -- a lineup draws the members and instruments it knows, and its no-lineup sentence reads the lineup
      (membersQuery.data?.members ?? NO_ROWS).map((member) => ({
        id: member.id,
        name: member.firstName,
        color: member.color,
      })),
    [membersQuery.data],
  );
  const lineupInstruments = useMemo(
    () =>
      // eslint-disable-next-line borso/no-default-on-unread-data -- a lineup draws the members and instruments it knows, and its no-lineup sentence reads the lineup
      (instrumentsQuery.data?.instruments ?? NO_ROWS).map((instrument) => ({
        id: instrument.id,
        name: instrument.name,
        icon: instrument.icon,
      })),
    [instrumentsQuery.data],
  );

  const showSection = (next: SongEditSection): void => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set(SONG_EDIT_SECTION_PARAM, next);
    setSearchParams(nextParams, { replace: true });
  };

  const defaultValues = useMemo<SongDraftState>(() => {
    if (isNew) return { ...BLANK_SONG_DRAFT, title: prefilledTitle };
    if (editedSong === undefined) return BLANK_SONG_DRAFT;
    const loadedSong = singleSongSchema.safeParse({ song: editedSong });
    if (!loadedSong.success) return BLANK_SONG_DRAFT;
    return songFromApi(loadedSong.data.song);
  }, [isNew, editedSong, prefilledTitle]);

  const formKey = isNew ? `new:${prefilledTitle}` : `${songId}:${editedSong?.id ?? 'loading'}`;
  const songOutcome = isNew || editedSong !== undefined ? 'read' : selectReadOutcome([songQuery]);

  const saveSong = async (value: SongDraftState): Promise<void> => {
    const body = payloadFromDraft(value);
    if (body === null) return;
    try {
      if (isNew) {
        await whenSaved(lockFormDuring(createSong.mutateAsync({ id: newSongId, ...body })), () =>
          navigateTo(`/catalog/${newSongId}`, { replace: true }),
        );
      } else {
        const change =
          value.seenSong === null
            ? { ...body, seen: { ...BLANK_SONG_DRAFT }, sourceTracksSeen: [] }
            : describeSongChange(body, value.seenSong);
        if (change !== null) updateSong.mutate({ id: songId, ...change });
        returnTo(`/catalog/${songId}`);
      }
    } catch (error) {
      setTakenTrack(selectTakenTrack(error));
    }
  };

  const removeSong = (): void => {
    if (songId === undefined || isNew) return;
    deleteSong.mutate({ id: songId });
    navigateTo('/catalog', { replace: true });
  };

  if (songOutcome === 'loading') {
    return (
      <p className="px-4 sm:px-9 py-4 sm:py-7 text-ink-soft italic text-meta">
        {t('common.loading')}
      </p>
    );
  }
  if (songOutcome === 'unread') {
    return (
      <NotFoundNotice
        message={sayWhenGone(songQuery.error, t('catalog.songNotFound'))}
        error={songQuery.error}
        backTo="/catalog"
        backLabel={t('catalog.backToCatalog')}
      />
    );
  }

  return (
    <SongEditForm
      key={formKey}
      isNew={isNew}
      songId={songId}
      defaultValues={defaultValues}
      section={section}
      members={lineupMembers}
      instruments={lineupInstruments}
      onSectionChange={showSection}
      onSubmit={saveSong}
      onDelete={removeSong}
      newLinkUrl={newLinkUrl}
      setNewLinkUrl={setNewLinkUrl}
      takenTrack={takenTrack}
    />
  );
}
