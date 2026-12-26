/** @Feature setlists */

import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { FilterMenu } from '../molecules/FilterMenu';
import { ADD_SONGS_FILTERS, type AddSongsFilter } from './add-songs.core';

export interface AddSongsSearchBarProps {
  readonly query: string;
  readonly filter: AddSongsFilter;
  readonly onQueryChange: (query: string) => void;
  readonly onFilterChange: (filter: AddSongsFilter) => void;
}

const FILTER_LABEL_KEY = {
  'not-in-setlist': 'setlist.addSongsFilterNotInSetlist',
  'concert-ready': 'setlist.addSongsFilterConcertReady',
  rehearsed: 'setlist.addSongsFilterRehearsed',
  learning: 'setlist.addSongsFilterToLearn',
  ideas: 'setlist.addSongsFilterIdeas',
} as const satisfies Readonly<Record<AddSongsFilter, string>>;

// @FollowsBlueprint molecule-presentational
export function AddSongsSearchBar(props: AddSongsSearchBarProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft">
          <Icon name="search" />
        </span>
        <Input
          type="search"
          maxLength={SONG_TEXT_FIELD_MAX_LENGTH}
          data-sheet-focus
          value={props.query}
          onChange={(event) => props.onQueryChange(event.target.value)}
          placeholder={t('setlist.addSongsSearch')}
          aria-label={t('setlist.addSongsSearch')}
          className="pl-9"
        />
      </div>
      <div>
        <FilterMenu
          options={ADD_SONGS_FILTERS.map((option) => ({
            value: option,
            label: t(FILTER_LABEL_KEY[option]),
          }))}
          value={props.filter}
          onChange={props.onFilterChange}
        />
      </div>
    </>
  );
}
