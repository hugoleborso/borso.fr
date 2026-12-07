import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockLabel } from '../atoms/BlockLabel';
import { Card } from '../atoms/Card';
import { FocusRow } from '../molecules/FocusRow';
import { QueryState } from '../molecules/QueryState';
import { useFocus } from '../../lib/queries/focus.queries';
import { useTopics } from '../../lib/queries/topics.queries';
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
    <section>
      <BlockLabel>{t('today.focus.label')}</BlockLabel>
      {missingQuery === undefined ? (
        matchedItems.length === 0 ? (
          <p className="m-0 py-2 text-body-sm text-ink-muted">{t('today.focus.none')}</p>
        ) : (
          <Card padding="none">
            <ul className="m-0 p-0 list-none">
              {matchedItems.map(({ item, topic }, index) => {
                const wordsKey = selectWeatherWordsKey(topic?.weather ?? null);
                return (
                  <FocusRow
                    key={item.title}
                    title={item.title}
                    weatherWords={wordsKey === null ? null : t(wordsKey)}
                    dotClassName={selectWeatherFillClass(topic?.weather ?? null)}
                    onOpen={() => setOpenIndex(index)}
                  />
                );
              })}
            </ul>
          </Card>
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
