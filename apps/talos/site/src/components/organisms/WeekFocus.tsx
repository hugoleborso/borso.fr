import { RECOMMENDED_FOCUS_ITEMS } from '@domain/focus.core';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BlockLabel } from '../atoms/BlockLabel';
import { Icon } from '../atoms/Icon';
import { ScrollingList } from '../atoms/ScrollingList';
import { FocusChip } from '../molecules/FocusChip';
import { QueryState } from '../molecules/QueryState';
import { useFocus } from '../../lib/queries/focus.queries';
import { useTopics } from '../../lib/queries/topics.queries';
import { FOCUS_PATH } from './focus-choice.core';
import { matchFocusTopics } from './focus-topic.core';
import { FocusTopicSheet } from './FocusTopicSheet';
import { selectWeatherFillClass, selectWeatherWordsKey } from './weather-words.core';

// @FollowsBlueprint organism-query-owning
export function WeekFocus(): JSX.Element {
  const { t } = useTranslation();
  const focus = useFocus();
  const topics = useTopics();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const missingQuery = [focus, topics].find((query) => query.data === undefined);
  const matchedItems = matchFocusTopics(focus.data?.items ?? [], topics.data?.topics ?? []);
  const openItem = openIndex === null ? undefined : matchedItems[openIndex];
  return (
    <section className="flex flex-col min-h-0">
      <BlockLabel>
        <Link
          to={FOCUS_PATH}
          className="inline-flex items-center gap-1 min-h-11 -my-3 text-inherit no-underline"
        >
          {t('today.focus.label')}
          <Icon name="chevron" size={14} />
        </Link>
      </BlockLabel>
      {missingQuery === undefined ? (
        matchedItems.length === 0 ? (
          <p className="m-0 py-2 text-body-sm text-ink-muted">{t('today.focus.none')}</p>
        ) : (
          <ScrollingList className="flex flex-wrap gap-x-1.5 gap-y-3 py-1.5">
            {matchedItems.map(({ item, topic }, index) => {
              const wordsKey = selectWeatherWordsKey(topic?.weather ?? null);
              return (
                <FocusChip
                  key={item.title}
                  title={item.title}
                  weatherWords={wordsKey === null ? null : t(wordsKey)}
                  dotClassName={selectWeatherFillClass(topic?.weather ?? null)}
                  isBeyondRecommended={index >= RECOMMENDED_FOCUS_ITEMS}
                  onOpen={() => setOpenIndex(index)}
                />
              );
            })}
          </ScrollingList>
        )
      ) : (
        <QueryState
          isPending={missingQuery.isPending}
          onRetry={() => void missingQuery.refetch()}
        />
      )}
      {openItem === undefined ? null : (
        <FocusTopicSheet matched={openItem} onClose={() => setOpenIndex(null)} />
      )}
    </section>
  );
}
