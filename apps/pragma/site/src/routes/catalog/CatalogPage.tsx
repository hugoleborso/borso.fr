/** @Feature songs */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useSearchParams } from 'react-router-dom';
import { BottomActions } from '../../components/atoms/BottomActions';
import { ButtonLink } from '../../components/atoms/ButtonLink';
import { Chip } from '../../components/atoms/Chip';
import { FilterMenu } from '../../components/molecules/FilterMenu';
import { PageHeader } from '../../components/molecules/PageHeader';
import { SearchBar } from '../../components/molecules/SearchBar';
import { CatalogList } from '../../components/organisms/CatalogList';
import type { SongCardProps } from '../../components/organisms/SongCard';
import { useFanWishSongIds } from '../../lib/queries/concert-friends.queries';
import { indexRows } from '../../lib/found-row.utils';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { useStudiesOverview } from '../../lib/queries/studies.queries';
import {
  buildCatalogFilterSearch,
  CATALOG_FILTER_PARAMETER,
  CATALOG_FILTERS,
  type CatalogFilter,
  describeCatalogBody,
  describeSongToLearn,
  FAN_WISHES_FILTER,
  parseCatalogFilter,
  selectCatalogEmptyMessageKey,
  selectFanWishedSongs,
  selectSongsToLearn,
  selectVisibleSongs,
  sortSongsByTitle,
  TO_LEARN_FILTER,
  toSongCard,
} from './catalog-page.core';
import { buildAddSongPath } from './add-song.core';

const NO_ROWS: readonly never[] = [];

const FILTER_LABEL_KEY = {
  all: 'catalog.filterAll',
  learning: 'catalog.filterToLearn',
  concert_ready: 'catalog.filterConcertReady',
  rehearsed: 'catalog.filterRehearsed',
  wip: 'catalog.filterWip',
  to_play: 'catalog.filterToPlay',
  idea: 'catalog.filterIdea',
  fans: 'catalog.filterFans',
} as const satisfies Readonly<Record<CatalogFilter, string>>;

/**
 * @Blueprint route-list-page
 * @BlueprintName Route List Page
 * @BlueprintUsage Use for a route that reads a collection and renders it as a list or a grid. Read everything, then let one pure function return the finished view, and only draw it here.
 * @BlueprintDescription Calls one query hook per domain it needs, funnels their errors into a single message and their loading flags into a single flag, then hands the derivation to `catalog-page.core.ts` so sorting, filtering and the To learn projection stay pure and testable. The route owns only the search text and reads its filter from the address, so coming back from a song keeps it, and the markup below is one list organism, so the page holds no layout primitive of its own.
 */
export function CatalogPage(): JSX.Element {
  const { t } = useTranslation();
  const songsQuery = useSongsList();
  const instrumentsQuery = useInstrumentsList();
  const overviewQuery = useStudiesOverview();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const filter = parseCatalogFilter(searchParams.get(CATALOG_FILTER_PARAMETER));
  const isToLearn = filter === TO_LEARN_FILTER;
  const isFanWishes = filter === FAN_WISHES_FILTER;
  const fanWishesQuery = useFanWishSongIds();
  const fanWishedSongIds = fanWishesQuery.data?.songIds ?? NO_ROWS;

  const listReads = [
    songsQuery,
    ...(isToLearn ? [overviewQuery] : []),
    ...(isFanWishes ? [fanWishesQuery] : []),
  ];

  const songs = useMemo(() => songsQuery.data?.songs ?? NO_ROWS, [songsQuery.data]);
  const instrumentsById = useMemo(
    () => indexRows(instrumentsQuery.data?.instruments),
    [instrumentsQuery.data],
  );
  const queue = overviewQuery.data?.queue ?? NO_ROWS;

  const cards = useMemo<SongCardProps[]>(() => {
    if (isToLearn) {
      return selectSongsToLearn(songs, queue, search).map((entry) => {
        const learned = describeSongToLearn(entry, instrumentsById);
        return toSongCard(entry.song, learned.detail, learned.instruments);
      });
    }
    if (isFanWishes) {
      return selectFanWishedSongs(sortSongsByTitle(songs), fanWishedSongIds, search).map((song) =>
        toSongCard(song, song.artist),
      );
    }
    return selectVisibleSongs(sortSongsByTitle(songs), filter, search).map((song) =>
      toSongCard(song, song.artist),
    );
  }, [isToLearn, isFanWishes, songs, queue, search, instrumentsById, filter, fanWishedSongIds]);

  const chooseFilter = (next: CatalogFilter): void => {
    setSearchParams(buildCatalogFilterSearch(next), { replace: true });
  };
  const body = describeCatalogBody(
    {
      cards: selectReadOutcome([songsQuery, instrumentsQuery]),
      list: selectReadOutcome(listReads),
    },
    cards.length,
  );

  return (
    <div className="max-w-3xl px-4 py-4 sm:px-9 sm:py-7 lg:max-w-[1280px]">
      <PageHeader
        title={t('catalog.title')}
        inline={
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t('catalog.searchPlaceholder')}
          />
        }
      >
        <div className="sm:hidden">
          <FilterMenu
            options={CATALOG_FILTERS.map((option) => ({
              value: option,
              label: t(FILTER_LABEL_KEY[option]),
            }))}
            value={filter}
            onChange={chooseFilter}
          />
        </div>
        <div
          role="group"
          aria-label={t('catalog.filterLabel')}
          className="flex flex-wrap gap-2 max-sm:hidden"
        >
          {CATALOG_FILTERS.map((option) => (
            <Chip key={option} pressed={option === filter} onPress={() => chooseFilter(option)}>
              {t(FILTER_LABEL_KEY[option])}
            </Chip>
          ))}
        </div>
      </PageHeader>

      {body.isLoading ? (
        <p className="text-ink-soft text-meta italic">{t('common.loading')}</p>
      ) : null}
      {body.isKnownEmpty ? (
        <p className="m-0 py-8 text-meta text-ink-soft italic">
          {t(selectCatalogEmptyMessageKey(search, filter))}
        </p>
      ) : null}
      {body.isListShown ? <CatalogList songs={cards} /> : null}
      <BottomActions>
        <ButtonLink variant="primary" size="lg" icon="plus" to={buildAddSongPath(search)}>
          {t('catalog.addSong')}
        </ButtonLink>
      </BottomActions>
    </div>
  );
}
