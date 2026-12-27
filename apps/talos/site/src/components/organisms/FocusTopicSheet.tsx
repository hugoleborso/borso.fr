import type { FocusItem } from '@domain/focus.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../atoms/BottomSheet';
import { ScrollingList } from '../atoms/ScrollingList';
import { WeatherDot } from '../atoms/WeatherDot';
import { LongText } from '../molecules/LongText';
import { QueryState } from '../molecules/QueryState';
import { toIsoDay } from '../../lib/calendar-day.utils';
import { useTodos } from '../../lib/queries/todos.queries';
import type { ListedTopic } from '../../lib/queries/topics.queries';
import { type MatchedFocusItem, selectTopicOpenTodos } from './focus-topic.core';
import { ListedTodoRow } from './ListedTodoRow';
import { mergeTodoLists } from './todo-list.core';
import { selectWeatherFillClass, selectWeatherWordsKey } from './weather-words.core';

export interface FocusTopicSheetProps {
  readonly matched: MatchedFocusItem<FocusItem, ListedTopic>;
  readonly onClose: () => void;
}

function TopicTodos({ topicPage }: { readonly topicPage: string }): JSX.Element {
  const { t } = useTranslation();
  const mainTodos = useTodos('main');
  const workTodos = useTodos('work');
  const today = toIsoDay(new Date());
  if (mainTodos.data === undefined || workTodos.data === undefined) {
    const failed = mainTodos.data === undefined ? mainTodos : workTodos;
    return <QueryState isPending={failed.isPending} onRetry={() => void failed.refetch()} />;
  }
  const openTodos = selectTopicOpenTodos(
    topicPage,
    mergeTodoLists(mainTodos.data.items, workTodos.data.items),
  );
  if (openTodos.length === 0) {
    return <p className="m-0 py-3 text-body-sm text-ink-muted">{t('today.focus.no-open-todo')}</p>;
  }
  return (
    <ScrollingList>
      {openTodos.map((todo) => (
        <ListedTodoRow key={`${todo.list}:${todo.id}`} todo={todo} today={today} isDetailed />
      ))}
    </ScrollingList>
  );
}

// @FollowsBlueprint organism-query-owning
export function FocusTopicSheet({ matched, onClose }: FocusTopicSheetProps): JSX.Element {
  const { t } = useTranslation();
  const { item, topic } = matched;
  const weather = topic?.weather ?? null;
  const wordsKey = selectWeatherWordsKey(weather);
  const explanation = topic?.reason ?? item.why ?? null;
  return (
    <BottomSheet title={item.title} closeLabel={t('common.close')} onClose={onClose}>
      <p className="flex items-center gap-2 m-0 text-caption text-ink-muted">
        <WeatherDot fillClassName={selectWeatherFillClass(weather)} />
        {wordsKey === null ? t('today.focus.label') : t(wordsKey)}
      </p>
      <div className="flex flex-col shrink-0 mt-1 max-h-21">
        <LongText
          title={item.title}
          titleLine={
            <h2 className="m-0 text-(length:--text-focus) leading-(--text-focus--line-height) font-bold text-ink wrap-anywhere">
              {item.title}
            </h2>
          }
        />
      </div>
      {explanation === null ? null : (
        <div className="flex flex-col shrink-0 mt-1 mb-2 max-h-18">
          <LongText
            title={t('today.focus.label')}
            titleLine={<p className="m-0 text-body-sm text-ink-soft">{explanation}</p>}
          />
        </div>
      )}
      {topic === null ? null : <TopicTodos topicPage={topic.page} />}
    </BottomSheet>
  );
}
