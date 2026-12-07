import type { Todo } from '@domain/todo.core';
import type { Weather } from '@domain/weather.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { BlockLabel } from '../atoms/BlockLabel';
import { Card } from '../atoms/Card';
import { WeatherDot } from '../atoms/WeatherDot';
import { AwaitedStationRow } from '../molecules/AwaitedStationRow';
import { QueryState } from '../molecules/QueryState';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { DISPLAY_LOCALE, formatShortDay } from '../../lib/calendar-day.utils';
import { useOpenCommitments } from '../../lib/queries/commitments.queries';
import { buildCommitmentHref, selectPageName } from '../../lib/wikilinks.core';
import { selectCommitmentHeadline } from './commitment-board.core';
import { ListedTodoRow } from './ListedTodoRow';
import { selectMeanderLane, selectMomentTone } from './today-agenda.core';
import type { ListedTodo } from './todo-list.core';
import { selectTodoMoment } from './todo-moments.core';
import { groupTodosByTopic, selectAwaitedCommitments } from './todo-topics.core';
import { selectWeatherFillClass } from './weather-words.core';

export interface TodayTopic {
  readonly page: string;
  readonly title: string;
  readonly weather: Weather | null;
  readonly reason: string | null;
  readonly commitmentPaths: readonly string[];
}

export interface TodoViewProps {
  readonly todos: readonly ListedTodo<Todo>[];
  readonly topics: readonly TodayTopic[];
  readonly isSorted: boolean;
  readonly today: string;
}

// @FollowsBlueprint organism-query-owning
export function TodoTopics({ todos, topics, isSorted, today }: TodoViewProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const commitments = useOpenCommitments();
  const groups = groupTodosByTopic(
    todos,
    topics,
    selectAwaitedCommitments(commitments.data?.items ?? []),
    today,
  );
  return (
    <div className="flex flex-col gap-4">
      {commitments.isError ? (
        <QueryState isPending={false} onRetry={() => void commitments.refetch()} />
      ) : null}
      {isSorted ? null : (
        <p className="m-0 text-body-sm text-ink-muted">{t('todo.topic.not-sorted')}</p>
      )}
      {groups.map((group) => (
        <section key={group.topic?.page ?? 'loose'}>
          {group.topic === null ? (
            <BlockLabel>{t('todo.topic.none')}</BlockLabel>
          ) : (
            <BlockLabel>
              <WeatherDot fillClassName={selectWeatherFillClass(group.topic.weather)} />
              <span className="shrink-0">{group.topic.title}</span>
              {group.topic.reason === null ? null : (
                <span className="min-w-0 font-normal truncate">{group.topic.reason}</span>
              )}
            </BlockLabel>
          )}
          <Card padding="none" className="px-1">
            <ul className="m-0 p-0 list-none">
              {group.todos.map((todo, index) => (
                <ListedTodoRow
                  key={`${todo.list}:${todo.id}`}
                  todo={todo}
                  today={today}
                  isDetailed
                  rail={{
                    lane: selectMeanderLane(index),
                    tone: selectMomentTone(selectTodoMoment(todo.dueDate, today)),
                    isFirst: index === 0,
                  }}
                />
              ))}
              {group.awaited.map((commitment, index) => {
                const headline = selectCommitmentHeadline(commitment, selectPageName);
                const href = buildCommitmentHref(commitment.path);
                const position = group.todos.length + index;
                return (
                  <AwaitedStationRow
                    key={commitment.path}
                    href={href}
                    lead={headline.lead}
                    text={headline.text}
                    waitingLine={
                      commitment.dueDate === undefined
                        ? t('todo.topic.waiting')
                        : t('todo.topic.waiting-until', {
                            date: formatShortDay(commitment.dueDate, DISPLAY_LOCALE),
                          })
                    }
                    rail={{
                      lane: selectMeanderLane(position),
                      tone: 'ahead',
                      isFirst: position === 0,
                    }}
                    onLongPress={() => {
                      openActionSheet({
                        title: commitment.title,
                        subject: { kind: 'commitment', path: commitment.path },
                        actions: [
                          {
                            labelKey: 'discuss.action.open',
                            icon: 'open',
                            onSelect: () => void navigate(href),
                          },
                        ],
                      });
                    }}
                  />
                );
              })}
            </ul>
            {group.isEmpty ? (
              <p className="m-0 px-3 py-3 text-body-sm text-ink-muted">
                {t('todo.topic.nothing-open')}
              </p>
            ) : null}
          </Card>
        </section>
      ))}
    </div>
  );
}
