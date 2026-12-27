/** @Feature bars */

import { SEARCH_QUERY_MAX_LENGTH } from '@domain/input-limits.core';
import { type JSX, useState } from 'react';
import { Autocomplete, Input, ListBox, ListBoxItem, SearchField } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { useSettledValue } from '@borso/shared/settled-value/settled-value.hook';
import { useIsOnline } from '../../lib/online-status.hook';
import { useBarPlaceSearch } from '../../lib/queries/bars.queries';
import { Card } from '../atoms/Card';
import { Icon } from '../atoms/Icon';
import { OfflineGlyph } from '../atoms/OfflineGlyph';
import { inputVariants } from '../atoms/input.variants';
import { composeClassName } from '../atoms/class-name.utils';
import { RecordName } from '../atoms/RecordName';
import { FailureSentence } from '../molecules/FailureSentence';

const DEBOUNCE_MS = 600;
const SEARCH_INPUT_CLASS = composeClassName(inputVariants(), 'pl-9');
const HIT_CLASS =
  'flex w-full min-h-11 cursor-pointer items-center gap-3 rounded-md border border-rule bg-leaf px-3 py-2 ' +
  'text-left text-ink transition-colors hover:border-rule-strong ' +
  'data-focus-visible:outline-3 data-focus-visible:outline-focus';
const OPENSTREETMAP_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

export interface BarPlaceHit {
  readonly placeId: string;
  readonly name: string;
  readonly address: string | null;
  readonly city: string | null;
  readonly phone: string | null;
}

export interface BarPlaceSearchProps {
  readonly onPick: (hit: BarPlaceHit) => void;
}

// @FollowsBlueprint organism-query-owning
export function BarPlaceSearch({ onPick }: BarPlaceSearchProps): JSX.Element {
  const { t } = useTranslation();
  const isOnline = useIsOnline();
  const [query, setQuery] = useState('');
  const { settledValue: debouncedQuery, settleLater } = useSettledValue('', DEBOUNCE_MS);

  const changeQuery = (nextQuery: string): void => {
    setQuery(nextQuery);
    settleLater(nextQuery.trim());
  };

  const search = useBarPlaceSearch(isOnline ? debouncedQuery : '');
  const hits = search.data?.hits ?? [];
  const hasSearched = search.data !== undefined && !search.isFetching;

  return (
    <Card className="mb-5">
      <h3 className="font-display text-title text-ink m-0 mb-3">{t('bars.searchTitle')}</h3>
      <Autocomplete inputValue={query} onInputChange={changeQuery} disableAutoFocusFirst>
        <SearchField aria-label={t('bars.searchTitle')} isDisabled={!isOnline} className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none">
            {isOnline ? <Icon name="search" /> : <OfflineGlyph />}
          </span>
          <Input
            maxLength={SEARCH_QUERY_MAX_LENGTH}
            placeholder={t('bars.searchPlaceholder')}
            className={SEARCH_INPUT_CLASS}
          />
        </SearchField>
        {search.error === null ? null : (
          <FailureSentence error={search.error} className="mt-3">
            {t('common.searchFailed')}
          </FailureSentence>
        )}
        {search.isFetching ? (
          <p className="text-meta text-ink-soft italic mt-3 mb-0">{t('common.loading')}</p>
        ) : null}
        {hasSearched && hits.length === 0 ? (
          <p className="text-meta text-ink-soft mt-3 mb-0">{t('bars.searchNoResult')}</p>
        ) : null}
        <ListBox
          aria-label={t('bars.searchTitle')}
          items={hits}
          onAction={(placeId) => {
            const picked = hits.find((hit) => hit.placeId === placeId);
            if (picked !== undefined) onPick(picked);
          }}
          className="flex flex-col gap-1.5 mt-3 mb-0 p-0 list-none"
        >
          {(hit) => (
            <ListBoxItem id={hit.placeId} textValue={hit.name} className={HIT_CLASS}>
              <span className="flex min-w-0 flex-col items-start">
                <RecordName name={hit.name} className="text-meta font-medium text-ink" />
                <span className="text-meta text-ink-soft">{hit.address ?? ''}</span>
              </span>
              <Icon name="chevR" className="ml-auto text-ink-faint" />
            </ListBoxItem>
          )}
        </ListBox>
      </Autocomplete>
      <p className="text-meta text-ink-soft mt-3 mb-0">
        <a
          href={OPENSTREETMAP_COPYRIGHT_URL}
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          {t('bars.searchAttribution')}
        </a>
      </p>
    </Card>
  );
}
