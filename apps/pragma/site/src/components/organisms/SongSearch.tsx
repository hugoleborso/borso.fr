/** @Feature songs */

import { type JSX, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { debounce } from '../../lib/debounce.utils';
import { useIsOnline } from '../../lib/online-status.hook';
import { type ExternalSongHit, useSongSearch } from '../../lib/queries/songs.queries';
import { AlbumCover } from '../atoms/AlbumCover';
import { Icon } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { RecordName } from '../atoms/RecordName';
import { OfflineGlyph } from '../atoms/OfflineGlyph';
import { keepEnterFromSubmitting } from '../atoms/enter-key.utils';
import { FailureSentence } from '../molecules/FailureSentence';
import { ListRow } from '../molecules/ListRow';

const DEBOUNCE_MS = 1000;

export type { ExternalSongHit };

export interface SongSearchProps {
  readonly onPick: (hit: ExternalSongHit) => void;
  readonly addedDeezerTrackIds?: readonly string[];
  readonly layout?: 'list' | 'dropdown';
}

const NONE_ADDED: readonly string[] = [];

const ROOT_CLASS_BY_LAYOUT = {
  list: 'flex min-h-0 flex-1 flex-col gap-2',
  dropdown: 'relative shrink-0',
} as const;

const ANSWER_CLASS_BY_LAYOUT = {
  // eslint-disable-next-line borso/no-vertical-scroll-container -- the search hits, the one list of a sheet whose body does not scroll
  list: 'min-h-0 flex-1 overflow-y-auto',
  dropdown:
    // eslint-disable-next-line borso/no-vertical-scroll-container -- the search hits, one list laid over a page that keeps its height
    'absolute inset-x-0 top-full z-10 mt-1 max-h-[40dvh] overflow-y-auto rounded-md bg-raised p-1 shadow-overlay',
} as const;

// @FollowsBlueprint organism-query-owning
export function SongSearch({
  onPick,
  addedDeezerTrackIds = NONE_ADDED,
  layout = 'list',
}: SongSearchProps): JSX.Element {
  const { t } = useTranslation();
  const isOnline = useIsOnline();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const publishDebouncedQuery = useMemo(
    () => debounce((nextQuery: string) => setDebouncedQuery(nextQuery), DEBOUNCE_MS),
    [],
  );

  const changeQuery = (nextQuery: string): void => {
    setQuery(nextQuery);
    publishDebouncedQuery(nextQuery.trim());
  };

  const pickHit = (hit: ExternalSongHit): void => {
    onPick(hit);
    if (layout === 'list') return;
    publishDebouncedQuery.cancel();
    setQuery('');
    setDebouncedQuery('');
  };

  const search = useSongSearch(isOnline ? debouncedQuery : '');
  const hits = search.data?.hits ?? [];
  const isLoading = search.isFetching;
  const hasSearched = search.data !== undefined && !isLoading;

  const hasAnswer = isLoading || hasSearched || search.error !== null;

  return (
    <div className={ROOT_CLASS_BY_LAYOUT[layout]}>
      <div className="relative shrink-0">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none">
          {isOnline ? <Icon name="search" /> : <OfflineGlyph />}
        </span>
        <Input
          type="search"
          value={query}
          disabled={!isOnline}
          onChange={(event) => changeQuery(event.target.value)}
          onKeyDown={keepEnterFromSubmitting}
          placeholder={t('catalog.searchSong')}
          className="pl-9"
          aria-label={t('catalog.searchSong')}
        />
      </div>
      {hasAnswer ? (
        <div className={ANSWER_CLASS_BY_LAYOUT[layout]}>
          {isLoading ? (
            <p className="text-meta text-ink-soft italic">{t('common.loading')}</p>
          ) : null}
          {search.error === null ? null : (
            <FailureSentence error={search.error}>{t('common.searchFailed')}</FailureSentence>
          )}
          {hits.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {hits.map((hit) => (
                <li key={hit.deezerTrackId}>
                  <SongSearchHitRow
                    hit={hit}
                    isAdded={addedDeezerTrackIds.includes(hit.deezerTrackId)}
                    onPick={pickHit}
                  />
                </li>
              ))}
            </ul>
          ) : null}
          {hasSearched && hits.length === 0 ? (
            <p className="text-meta text-ink-soft italic">{t('catalog.searchNoResults')}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

interface SongSearchHitRowProps {
  readonly hit: ExternalSongHit;
  readonly isAdded: boolean;
  readonly onPick: (hit: ExternalSongHit) => void;
}

function SongSearchHitRow({ hit, isAdded, onPick }: SongSearchHitRowProps): JSX.Element {
  const { t } = useTranslation();
  const secondaryParts = [hit.album, hit.durationLabel].filter((part) => part !== null);
  const secondary = secondaryParts.join(' · ');
  return (
    <ListRow
      onClick={() => onPick(hit)}
      disabled={isAdded}
      isChevronShown={false}
      leading={<AlbumCover title={hit.title} deezerAlbumId={hit.deezerAlbumId} />}
      trailing={
        isAdded ? (
          <span className="flex shrink-0 items-center gap-1 text-meta text-ink-soft">
            <Icon name="check" size="sm" />
            {t('catalog.sourceTracks.added')}
          </span>
        ) : null
      }
      className="rounded-sm px-2 py-1.5 text-meta hover:bg-hover"
    >
      <RecordName
        name={[hit.artist, hit.title, ...secondaryParts].join(' · ')}
        namesInSentence={[hit.artist, hit.title]}
        className="flex-1"
      >
        <span className="font-medium text-ink">{hit.artist}</span>
        <span className="text-ink-soft"> — </span>
        <span>{hit.title}</span>
        {secondary.length > 0 ? <span className="text-ink-soft"> ({secondary})</span> : null}
        {hit.titleVersion === null ? null : (
          <span className="block text-ink-soft italic">{hit.titleVersion}</span>
        )}
      </RecordName>
    </ListRow>
  );
}
