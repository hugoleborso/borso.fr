/** @Feature songs */

import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import { type JSX, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { lockFormDuring, whenSaved } from '../../lib/saving-follow-up.setup';
import { debounce } from '../../lib/debounce.utils';
import { useIsOnline } from '../../lib/online-status.hook';
import { focusFieldAboveKeyboard } from '../../lib/keyboard-reveal.adapter';
import { useNavigateTo } from '../../lib/navigation.hook';
import { selectTakenTrack, type TakenDeezerTrack } from '../../lib/queries/song-save-refusal.core';
import { useCreateSong, useSongSearch } from '../../lib/queries/songs.queries';
import {
  type AddSongDraft,
  applyPickedTrack,
  buildNewSongPayload,
  canAddSong,
  shouldSearchMusicServiceFor,
  startAddSongDraft,
} from '../../routes/catalog/add-song.core';
import { SONG_STATUS_LABEL_KEY } from '../../routes/catalog/song-draft.core';
import { AlbumCover } from '../atoms/AlbumCover';
import { BottomActions } from '../atoms/BottomActions';
import { Button } from '../atoms/Button';
import { Chip } from '../atoms/Chip';
import { Input } from '../atoms/Input';
import { OfflineGlyph } from '../atoms/OfflineGlyph';
import { composeClassName } from '../atoms/class-name.utils';
import { DeezerTrackTakenNotice } from '../molecules/DeezerTrackTakenNotice';
import { SongActionRow } from '../molecules/PickableSongRow';
import { SONG_STATUSES } from '@domain/song-status.core';
import { useNewRecordId } from '../molecules/new-record-id.hook';

export interface AddSongFormProps {
  readonly initialTitle: string;
}

const SEARCH_DEBOUNCE_MS = 400;
const LABEL_CLASS = 'text-label font-medium tracking-wider text-ink-soft uppercase';

// @FollowsBlueprint organism-query-owning
export function AddSongForm({ initialTitle }: AddSongFormProps): JSX.Element {
  const { t } = useTranslation();
  const isOnline = useIsOnline();
  const navigateTo = useNavigateTo();
  const createSong = useCreateSong();
  const { id: newSongId } = useNewRecordId();
  const [draft, setDraft] = useState<AddSongDraft>(() => startAddSongDraft(initialTitle));
  const [searchedTitle, setSearchedTitle] = useState(initialTitle.trim());
  const [takenTrack, setTakenTrack] = useState<TakenDeezerTrack | null>(null);
  const publishSearchedTitle = useMemo(
    () => debounce((title: string) => setSearchedTitle(title), SEARCH_DEBOUNCE_MS),
    [],
  );
  const isSearching = shouldSearchMusicServiceFor(searchedTitle, draft.pickedTrack);
  const search = useSongSearch(isSearching && isOnline ? searchedTitle : '');
  const hits = isSearching ? search.data?.hits : [];
  const isSearchCutOff = isSearching && !isOnline;
  const isServiceListed = isSearchCutOff || (hits !== undefined && hits.length > 0);

  const changeTitle = (title: string): void => {
    setDraft({ ...draft, title, pickedTrack: null });
    publishSearchedTitle(title.trim());
  };

  const addSong = async (): Promise<void> => {
    setTakenTrack(null);
    try {
      const song = { id: newSongId, ...buildNewSongPayload(draft) };
      await whenSaved(lockFormDuring(createSong.mutateAsync(song)), () =>
        navigateTo(`/catalog/${newSongId}`, { replace: true }),
      );
    } catch (error) {
      setTakenTrack(selectTakenTrack(error));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <label className={LABEL_CLASS} htmlFor="add-song-title">
        {t('catalog.songTitle')}
      </label>
      <div className="flex items-center gap-3">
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
      {isServiceListed ? (
        <section className="flex flex-col gap-1">
          <h2 className={composeClassName(LABEL_CLASS, 'flex items-center gap-1.5')}>
            {isSearchCutOff ? <OfflineGlyph /> : null}
            {t('setlist.addSongsFromService')}
          </h2>
          <ul className="m-0 flex list-none flex-col p-0">
            {hits?.map((hit) => (
              <li key={hit.deezerTrackId}>
                <SongActionRow
                  title={hit.title}
                  detail={hit.artist}
                  leading={<AlbumCover title={hit.title} deezerAlbumId={hit.deezerAlbumId} />}
                  isDisabled={createSong.isPending}
                  onSelect={() => setDraft(applyPickedTrack(draft, hit))}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <label className={LABEL_CLASS} htmlFor="add-song-artist">
        {t('catalog.artist')}
      </label>
      <Input
        id="add-song-artist"
        type="text"
        value={draft.artist}
        maxLength={SONG_TEXT_FIELD_MAX_LENGTH}
        onChange={(event) => setDraft({ ...draft, artist: event.target.value })}
      />
      <span className={LABEL_CLASS}>{t('catalog.status')}</span>
      <div role="group" aria-label={t('catalog.status')} className="flex flex-wrap gap-2">
        {SONG_STATUSES.map((status) => (
          <Chip
            key={status}
            pressed={draft.status === status}
            onPress={() => setDraft({ ...draft, status })}
          >
            {t(SONG_STATUS_LABEL_KEY[status])}
          </Chip>
        ))}
      </div>
      {takenTrack === null ? null : <DeezerTrackTakenNotice takenTrack={takenTrack} />}
      <BottomActions>
        <Button
          variant="primary"
          size="lg"
          icon="plus"
          disabled={!canAddSong(draft) || createSong.isPending}
          onClick={() => void addSong()}
        >
          {t('catalog.addSong')}
        </Button>
      </BottomActions>
    </div>
  );
}
