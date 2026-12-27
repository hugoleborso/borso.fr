/** @Feature audience-voting */

import { SEARCH_QUERY_MAX_LENGTH } from '@domain/input-limits.core';
import { type JSX, useState } from 'react';
import { Autocomplete, Input, ListBox, ListBoxItem, SearchField } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { useSettledValue } from '@borso/shared/settled-value/settled-value.hook';
import { useSuggestionSearch, useSuggestSong } from '../../lib/queries/audience.queries';
import { Icon } from '../atoms/Icon';
import { composeClassName } from '../atoms/class-name.utils';
import { inputVariants } from '../atoms/input.variants';
import { RecordName } from '../atoms/RecordName';
import { selectSuggestionOutcome } from './suggest-song.core';
import { useFailureSaid } from '../molecules/failure-said.hook';

const DEBOUNCE_MS = 600;
const SEARCH_INPUT_CLASS = composeClassName(inputVariants(), 'pl-9');
const HIT_CLASS =
  'flex w-full min-h-11 cursor-pointer flex-col items-start gap-0.5 rounded-sm px-2 py-2 text-left text-meta ' +
  'text-ink hover:bg-hover data-focus-visible:outline-3 data-focus-visible:outline-focus';

export interface SuggestSongFieldProps {
  readonly sessionId: string;
  readonly ballotToken: string | null;
}

// @FollowsBlueprint organism-query-owning
export function SuggestSongField({ sessionId, ballotToken }: SuggestSongFieldProps): JSX.Element {
  const { t } = useTranslation();
  const [typedQuery, setTypedQuery] = useState('');
  const { settledValue: settledQuery, settleLater, settleNow } = useSettledValue('', DEBOUNCE_MS);
  const search = useSuggestionSearch(settledQuery);
  const searchFailure = useFailureSaid(search.error);
  const suggestSong = useSuggestSong();

  const changeQuery = (nextQuery: string): void => {
    setTypedQuery(nextQuery);
    settleLater(nextQuery.trim());
  };

  const pickResult = (trackId: string): void => {
    if (ballotToken === null) return;
    suggestSong.mutate({ sessionId, trackId, ballotToken });
    setTypedQuery('');
    settleNow('');
  };

  const outcome = selectSuggestionOutcome({
    query: settledQuery,
    isSearching: search.isFetching,
    searchError: search.error,
    hitCount: search.data?.hits.length ?? 0,
  });

  return (
    <section className="flex flex-col gap-2">
      <Autocomplete inputValue={typedQuery} onInputChange={changeQuery} disableAutoFocusFirst>
        <SearchField
          aria-label={t('audience.suggestTitle')}
          isDisabled={ballotToken === null}
          className="relative"
        >
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none">
            <Icon name="search" />
          </span>
          <Input
            maxLength={SEARCH_QUERY_MAX_LENGTH}
            placeholder={t('audience.suggestPlaceholder')}
            className={SEARCH_INPUT_CLASS}
          />
        </SearchField>
        {outcome.messageKey === null ? null : (
          <p
            ref={searchFailure}
            className="text-meta text-ink-soft italic"
            role={outcome.isFailure ? 'alert' : undefined}
          >
            {t(outcome.messageKey)}
          </p>
        )}
        {search.data === undefined || search.data.hits.length === 0 ? null : (
          <ListBox
            aria-label={t('audience.suggestTitle')}
            items={search.data.hits}
            onAction={(trackId) => pickResult(String(trackId))}
            className="m-0 flex list-none flex-col gap-1 rounded-md border border-rule bg-leaf p-1"
          >
            {(hit) => (
              <ListBoxItem id={hit.deezerTrackId} textValue={hit.title} className={HIT_CLASS}>
                <RecordName name={hit.title} className="font-medium text-ink" />
                <RecordName name={hit.artist} keptLines="one" className="text-meta text-ink-soft" />
              </ListBoxItem>
            )}
          </ListBox>
        )}
      </Autocomplete>
    </section>
  );
}
