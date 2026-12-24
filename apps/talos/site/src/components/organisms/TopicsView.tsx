import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollingList } from '../atoms/ScrollingList';
import { WeatherDot } from '../atoms/WeatherDot';
import { GraphListRow } from '../molecules/GraphListRow';
import { QueryState } from '../molecules/QueryState';
import { useGraph } from '../../lib/queries/brain.queries';
import { useTopics } from '../../lib/queries/topics.queries';
import { joinTopicLine, listTopicPeople, summarizePeople } from './graph-topics.core';
import { selectWeatherFillClass, selectWeatherWordsKey } from './weather-words.core';

export interface TopicsViewProps {
  readonly today: string;
  readonly onCentre: (pageId: string) => void;
}

// @FollowsBlueprint organism-query-owning
export function TopicsView({ today, onCentre }: TopicsViewProps): JSX.Element {
  const { t } = useTranslation();
  const topics = useTopics();
  const graph = useGraph(today);
  if (topics.data === undefined) {
    return <QueryState isPending={topics.isPending} onRetry={() => void topics.refetch()} />;
  }
  if (topics.data.topics.length === 0) {
    return <p className="m-0 py-4 text-body-sm text-ink-muted">{t('todo.topic.not-sorted')}</p>;
  }
  const linked = graph.data;
  const peopleState =
    linked === undefined && !graph.isPending ? (
      <QueryState isPending={false} onRetry={() => void graph.refetch()} />
    ) : null;
  return (
    <>
      {peopleState}
      <ScrollingList className="flex-1">
        {topics.data.topics.map((topic) => {
          const wordsKey = selectWeatherWordsKey(topic.weather);
          const people =
            linked === undefined ? null : summarizePeople(listTopicPeople(linked, topic.page));
          return (
            <GraphListRow
              key={topic.page}
              leading={<WeatherDot fillClassName={selectWeatherFillClass(topic.weather)} />}
              title={topic.title}
              detail={joinTopicLine(
                wordsKey === null ? null : t(wordsKey),
                people === null ? null : t(people.key, people.values),
              )}
              onSelect={() => onCentre(topic.page)}
            />
          );
        })}
      </ScrollingList>
    </>
  );
}
