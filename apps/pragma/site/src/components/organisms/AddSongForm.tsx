/** @Feature songs */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { lockFormDuring, whenSaved } from '../../lib/saving-follow-up.setup';
import { useSettledValue } from '@borso/shared/settled-value/settled-value.hook';
import { listChangedFields } from '../../lib/form-values.utils';
import { useIsOnline } from '../../lib/online-status.hook';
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
import { isSubmitDisabled } from '../../lib/form-submit.utils';
import { AlbumCover } from '../atoms/AlbumCover';
import { BottomActions } from '../atoms/BottomActions';
import { Button } from '../atoms/Button';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import { Input } from '../atoms/Input';
import { FIELD_LABEL_CLASS, LabelledField } from '../atoms/LabelledField';
import { OfflineGlyph } from '../atoms/OfflineGlyph';
import { DeezerTrackTakenNotice } from '../molecules/DeezerTrackTakenNotice';
import { SongActionRow } from '../molecules/PickableSongRow';
import { SONG_STATUSES } from '@domain/song-status.core';
import { describeServiceSearch, selectServiceQuery } from './music-service-search.core';
import { SongSourceTracksField } from './SongSourceTracksField';
import { useNewRecordId } from '../molecules/new-record-id.hook';

export interface AddSongFormProps {
  readonly initialTitle: string;
}

const SEARCH_DEBOUNCE_MS = 400;
const TITLE_MISSING_ID = 'add-song-title-missing';

// @FollowsBlueprint organism-query-owning
export function AddSongForm({ initialTitle }: AddSongFormProps): JSX.Element {
  const { t } = useTranslation();
  const isOnline = useIsOnline();
  const navigateTo = useNavigateTo();
  const createSong = useCreateSong();
  const { id: newSongId } = useNewRecordId();
  const isAdding = useIsSending(createSong.sends, { id: newSongId });
  const { settledValue: searchedTitle, settleLater } = useSettledValue(
    initialTitle.trim(),
    SEARCH_DEBOUNCE_MS,
  );
  const [takenTrack, setTakenTrack] = useState<TakenDeezerTrack | null>(null);
  const form = useForm({
    defaultValues: startAddSongDraft(initialTitle),
    onSubmit: async ({ value }) => {
      await addSong(value);
    },
  });
  const draft = useSelector(form.store, (state) => state.values);
  const isSearching = shouldSearchOwnTrackFor(searchedTitle, draft);
  const search = useSongSearch(selectServiceQuery(isSearching, isOnline, searchedTitle));
  const service = describeServiceSearch({ isSearching, isOnline, hits: search.data?.hits });
  const isAddable = canAddSong(draft);

  const writeDraft = (next: AddSongDraft): void => {
    for (const field of listChangedFields(form.state.values, next)) {
      form.setFieldValue(field, next[field]);
    }
  };

  const changeTitle = (title: string): void => {
    writeDraft({ ...draft, title, pickedTrack: null });
    settleLater(title.trim());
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
      {service.isListed ? (
        <section className={composeClassName('flex flex-col gap-1', service.hasHits && 'min-h-19')}>
          <h2
            className={composeClassName(
              'm-0 flex shrink-0 items-center gap-1.5',
              FIELD_LABEL_CLASS,
            )}
          >
            {service.isCutOff ? <OfflineGlyph /> : null}
            {t('setlist.addSongsFromService')}
          </h2>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- the tracks of the music service, the one list of a page that does not scroll
            className="m-0 min-h-0 list-none overflow-y-auto p-0"
          >
            {service.hits.map((hit) => (
              <li key={hit.deezerTrackId}>
                <SongActionRow
                  title={hit.title}
                  detail={hit.artist}
                  leading={<AlbumCover title={hit.title} deezerAlbumId={hit.deezerAlbumId} />}
                  // eslint-disable-next-line borso/row-waits-for-itself -- the tracks fill one form, and the whole form is leaving
                  isDisabled={isAdding}
                  onSelect={() => writeDraft(applyPickedTrack(draft, hit))}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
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
        {isAddable ? null : (
          <p id={TITLE_MISSING_ID} className="m-0 text-meta text-ink-soft" role="status">
            {t('catalog.titleMissing')}
          </p>
        )}
        <Button
          variant="primary"
          size="lg"
          icon="plus"
          disabled={isSubmitDisabled(isAddable, isAdding)}
          aria-describedby={TITLE_MISSING_ID}
          onClick={() => void form.handleSubmit()}
        >
          {t('catalog.addSong')}
        </Button>
      </BottomActions>
    </div>
  );
}
