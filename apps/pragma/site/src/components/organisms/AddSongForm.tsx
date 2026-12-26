/** @Feature songs */

import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import { useForm, useSelector } from '@tanstack/react-form';
import { type JSX, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { lockFormDuring, whenSaved } from '../../lib/outbox-saving.setup';
import { debounce } from '../../lib/debounce.utils';
import { focusFieldAboveKeyboard } from '../../lib/keyboard-reveal.adapter';
import { useNavigateTo } from '../../lib/navigation.hook';
import { selectTakenTrack, type TakenDeezerTrack } from '../../lib/queries/song-save-refusal.core';
import { useCreateSong, useSongSearch } from '../../lib/queries/songs.queries';
import {
  type AddSongDraft,
  applyPickedTrack,
  applySourceTracks,
  buildNewSongPayload,
  canAddSong,
  shouldSearchOwnTrackFor,
  startAddSongDraft,
} from '../../routes/catalog/add-song.core';
import { SONG_STATUS_LABEL_KEY } from '../../routes/catalog/song-draft.core';
import { AlbumCover } from '../atoms/AlbumCover';
import { BottomActions } from '../atoms/BottomActions';
import { Button } from '../atoms/Button';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import { Input } from '../atoms/Input';
import { FIELD_LABEL_CLASS, LabelledField } from '../atoms/LabelledField';
import { DeezerTrackTakenNotice } from '../molecules/DeezerTrackTakenNotice';
import { SongActionRow } from '../molecules/PickableSongRow';
import { SONG_STATUSES } from '@domain/song-status.core';
import { SongSourceTracksField } from './SongSourceTracksField';
import { useNewRecordId } from '../molecules/new-record-id.hook';

export interface AddSongFormProps {
  readonly initialTitle: string;
}

const SEARCH_DEBOUNCE_MS = 400;

// @FollowsBlueprint organism-query-owning
export function AddSongForm({ initialTitle }: AddSongFormProps): JSX.Element {
  const { t } = useTranslation();
  const navigateTo = useNavigateTo();
  const createSong = useCreateSong();
  const { id: newSongId } = useNewRecordId();
  const [searchedTitle, setSearchedTitle] = useState(initialTitle.trim());
  const [takenTrack, setTakenTrack] = useState<TakenDeezerTrack | null>(null);
  const publishSearchedTitle = useMemo(
    () => debounce((title: string) => setSearchedTitle(title), SEARCH_DEBOUNCE_MS),
    [],
  );
  const form = useForm({
    defaultValues: startAddSongDraft(initialTitle),
    onSubmit: async ({ value }) => {
      await addSong(value);
    },
  });
  const draft = useSelector(form.store, (state) => state.values);
  const isSearching = shouldSearchOwnTrackFor(searchedTitle, draft);
  const search = useSongSearch(isSearching ? searchedTitle : '');
  const hits = isSearching ? search.data?.hits : [];

  const writeDraft = (next: AddSongDraft): void => {
    form.setFieldValue('title', next.title);
    form.setFieldValue('artist', next.artist);
    form.setFieldValue('status', next.status);
    form.setFieldValue('pickedTrack', next.pickedTrack);
    form.setFieldValue('sourceTracks', next.sourceTracks);
    form.setFieldValue('durationSeconds', next.durationSeconds);
    form.setFieldValue('isDurationTyped', next.isDurationTyped);
  };

  const changeTitle = (title: string): void => {
    writeDraft({ ...draft, title, pickedTrack: null });
    publishSearchedTitle(title.trim());
  };

  const addSong = async (value: AddSongDraft): Promise<void> => {
    setTakenTrack(null);
    try {
      const song = { id: newSongId, ...buildNewSongPayload(value) };
      await whenSaved(lockFormDuring(createSong.mutateAsync(song)), () =>
        navigateTo(`/catalog/${newSongId}`, { replace: true }),
      );
    } catch (error) {
      setTakenTrack(selectTakenTrack(error));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 max-sm:short-screen:gap-2">
      <div className="grid shrink-0 grid-cols-2 gap-3">
        <LabelledField id="add-song-title" label={t('catalog.songTitle')}>
          <div className="flex items-center gap-2">
            {draft.pickedTrack === null ? null : (
              <AlbumCover title={draft.title} deezerAlbumId={draft.pickedTrack.deezerAlbumId} />
            )}
            <Input
              ref={focusFieldAboveKeyboard}
              id="add-song-title"
              type="text"
              enterKeyHint="search"
              className="scroll-mt-12"
              value={draft.title}
              maxLength={SONG_TEXT_FIELD_MAX_LENGTH}
              onChange={(event) => changeTitle(event.target.value)}
            />
          </div>
        </LabelledField>
        <LabelledField id="add-song-artist" label={t('catalog.artist')}>
          <Input
            id="add-song-artist"
            type="text"
            value={draft.artist}
            maxLength={SONG_TEXT_FIELD_MAX_LENGTH}
            onChange={(event) => form.setFieldValue('artist', event.target.value)}
          />
        </LabelledField>
      </div>
      {hits === undefined || hits.length === 0 ? null : (
        <section className="flex min-h-19 flex-col gap-1">
          <h2 className={composeClassName('m-0 shrink-0', FIELD_LABEL_CLASS)}>
            {t('setlist.addSongsFromService')}
          </h2>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- the tracks of the music service, the one list of a page that does not scroll
            className="m-0 min-h-0 list-none overflow-y-auto p-0"
          >
            {hits.map((hit) => (
              <li key={hit.deezerTrackId}>
                <SongActionRow
                  title={hit.title}
                  detail={hit.artist}
                  leading={<AlbumCover title={hit.title} deezerAlbumId={hit.deezerAlbumId} />}
                  isDisabled={createSong.isPending}
                  onSelect={() => writeDraft(applyPickedTrack(draft, hit))}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex shrink-0 flex-col gap-1.5">
        <span className={composeClassName(FIELD_LABEL_CLASS, 'max-sm:short-screen:sr-only')}>
          {t('catalog.status')}
        </span>
        <div role="group" aria-label={t('catalog.status')} className="flex flex-wrap gap-2">
          {SONG_STATUSES.map((status) => (
            <Chip
              key={status}
              pressed={draft.status === status}
              onPress={() => form.setFieldValue('status', status)}
            >
              {t(SONG_STATUS_LABEL_KEY[status])}
            </Chip>
          ))}
        </div>
      </div>
      <SongSourceTracksField
        value={draft}
        onChange={(next) => writeDraft(applySourceTracks(draft, next))}
      />
      {takenTrack === null ? null : <DeezerTrackTakenNotice takenTrack={takenTrack} />}
      <BottomActions>
        <Button
          variant="primary"
          size="lg"
          icon="plus"
          disabled={!canAddSong(draft) || createSong.isPending}
          onClick={() => void form.handleSubmit()}
        >
          {t('catalog.addSong')}
        </Button>
      </BottomActions>
    </div>
  );
}
