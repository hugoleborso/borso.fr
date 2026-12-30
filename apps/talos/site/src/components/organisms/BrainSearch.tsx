import { SEARCH_QUERY_MAX_LENGTH } from '@domain/search.core';
import { useSettledValue } from '@borso/shared/settled-value/settled-value.hook';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card } from '../atoms/Card';
import { Icon } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { PageTitle } from '../atoms/PageTitle';
import { Spinner } from '../atoms/Spinner';
import { EmptyState } from '../molecules/EmptyState';
import { QueryState } from '../molecules/QueryState';
import { SearchResultRow } from '../molecules/SearchResultRow';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { useBrainSearch } from '../../lib/queries/brain.queries';
import { readTitleText } from '../../lib/plain-text.core';
import { buildPageHref } from '../../lib/wikilinks.core';
import { LatePages } from './LatePages';
import { MemoryShortcuts } from './MemoryShortcuts';
import {
  describeBrainSearch,
  isSearchableQuery,
  normaliseSearchQuery,
  SEARCH_DEBOUNCE_MS,
  selectExcerptText,
} from './brain-search.core';

const ROOM_CLASS_NAME =
  '[--room:clamp(0.125rem,calc((var(--screen-frame-height)-22.75rem)/5.25),1rem)] [&>header]:pt-(--room) [&>header]:pb-[calc(var(--room)*1.25)]';

// @FollowsBlueprint organism-query-owning
export function BrainSearch(): JSX.Element {
  const { t } = useTranslation();
  const [typedQuery, setTypedQuery] = useState('');
  const { settledValue, settleLater } = useSettledValue('', SEARCH_DEBOUNCE_MS);
  const query = normaliseSearchQuery(settledValue);
  const isSearchable = isSearchableQuery(query);
  const search = useBrainSearch(query, isSearchable);
  const { isFailureShown, isLoading, hits } = describeBrainSearch(isSearchable, search);

  return (
    <div className={ROOM_CLASS_NAME}>
      <PageTitle hasMark>{t('brain.title')}</PageTitle>
      <div className="flex flex-col gap-(--room)">
        {isSearchable ? null : <LatePages />}
        <label className="relative block">
          <span className="sr-only">{t('brain.search.label')}</span>
          <Icon
            name="search"
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none"
          />
          <Input
            type="search"
            maxLength={SEARCH_QUERY_MAX_LENGTH}
            value={typedQuery}
            onChange={(event) => {
              setTypedQuery(event.target.value);
              settleLater(event.target.value);
            }}
            placeholder={t('brain.search.placeholder')}
            className="pl-10"
            enterKeyHint="search"
            autoCorrect="off"
          />
        </label>
        {isSearchable ? null : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/brain/graph"
                className="flex items-center gap-2 min-h-12 px-3 rounded-lg border border-line bg-surface text-sm font-medium text-ink no-underline"
              >
                <Icon name="brain" size={18} className="text-bronze" />
                {t('brain.graph-link')}
              </Link>
              <Link
                to={buildPageHref('index')}
                className="flex items-center gap-2 min-h-12 px-3 rounded-lg border border-line bg-surface text-sm font-medium text-ink no-underline"
              >
                <Icon name="link" size={18} className="text-bronze" />
                {t('brain.home-link')}
              </Link>
            </div>
            <MemoryShortcuts />
          </>
        )}
        {isFailureShown ? (
          <QueryState isPending={false} onRetry={() => void search.refetch()} />
        ) : null}
        {isLoading ? <Spinner label={t('common.loading')} /> : null}
        {hits === null ? null : (
          <Card padding="none" className="px-4">
            <ul className="m-0 p-0 list-none">
              {hits.map((result) => (
                <SearchResultRow
                  key={result.path}
                  href={buildPageHref(result.path)}
                  title={readTitleText(result.title, result.pageTitles)}
                  path={result.path}
                  excerpt={selectExcerptText(result.excerpt, result.title, result.pageTitles)}
                  onLongPress={() => {
                    openActionSheet({
                      title: readTitleText(result.title, result.pageTitles),
                      subject: { kind: 'page', path: result.path },
                    });
                  }}
                />
              ))}
              {hits.length === 0 ? (
                <li>
                  <EmptyState icon="search" label={t('brain.search.empty')} />
                </li>
              ) : null}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
