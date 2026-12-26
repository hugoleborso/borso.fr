import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { WeatherDot } from '../atoms/WeatherDot';
import { AwaitedStationRow } from '../molecules/AwaitedStationRow';
import { ListCard } from '../molecules/ListCard';
import { ListGroup } from '../atoms/ListGroup';
import { LongText } from '../molecules/LongText';
import { QueryState } from '../molecules/QueryState';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { useCommitmentSheetActions } from '../../lib/commitment-actions.hook';
import { DISPLAY_LOCALE, formatShortDay } from '../../lib/calendar-day.utils';
import { useOpenCommitments } from '../../lib/queries/commitments.queries';
import type { NamedTodo } from '../../lib/queries/todos.queries';
import type { ListedTopic } from '../../lib/queries/topics.queries';
import { buildPageNamer } from '../../lib/plain-text.core';
import { buildCommitmentHref } from '../../lib/wikilinks.core';
import { selectCommitmentHeadline } from './commitment-board.core';
import { ListedTodoRow } from './ListedTodoRow';
import { selectMeanderLane, selectMeanderStretch, selectMomentTone } from './today-agenda.core';
import type { ListedTodo } from './todo-list.core';
import { selectTodoMoment } from './todo-moments.core';
import { groupTodosByTopic, selectAwaitedCommitments } from './todo-topics.core';
import { selectWeatherFillClass } from './weather-words.core';

export interface TodoViewProps {
  readonly todos: readonly ListedTodo<NamedTodo>[];
  readonly topics: readonly ListedTopic[];
  readonly isSorted: boolean;
  readonly today: string;
}

const ONE_GLANCE_TITLE_LENGTH = 80;

function TopicTitle({ title }: { readonly title: string }): JSX.Element {
  const drawn = <span className="max-w-full wrap-anywhere">{title}</span>;
  if (title.length <= ONE_GLANCE_TITLE_LENGTH) return drawn;
  return (
    <span className="flex flex-col max-w-full max-h-11">
      <LongText title={title} titleLine={drawn} />
    </span>
  );
}

// @FollowsBlueprint organism-query-owning
export function TodoTopics({ todos, topics, isSorted, today }: TodoViewProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const selectSheetActions = useCommitmentSheetActions();
  const commitments = useOpenCommitments();
  const groups = groupTodosByTopic(
    todos,
    topics,
    selectAwaitedCommitments(commitments.data?.items ?? []),
    today,
  );
  return (
    <div className="flex flex-col gap-3 min-h-0">
      {commitments.isError ? (
        <QueryState isPending={false} onRetry={() => void commitments.refetch()} />
      ) : null}
      {isSorted ? null : (
        <p className="m-0 text-body-sm text-ink-muted">{t('todo.topic.not-sorted')}</p>
      )}
      <ListCard>
        {groups.map((group) => (
          <ListGroup
            key={group.topic?.page ?? 'loose'}
            title={
              group.topic === null ? (
                t('todo.topic.none')
              ) : (
                <>
                  <WeatherDot fillClassName={selectWeatherFillClass(group.topic.weather)} />
                  <span className="flex flex-1 flex-wrap gap-x-2 min-w-0">
                    <TopicTitle title={group.topic.title} />
                    {group.topic.reason === null ? null : (
                      <span className="flex-1 basis-32 min-w-0 font-normal truncate">
                        {group.topic.reason}
                      </span>
                    )}
                  </span>
                </>
              )
            }
          >
            {group.todos.map((todo, index) => (
              <ListedTodoRow
                key={`${todo.list}:${todo.id}`}
                todo={todo}
                today={today}
                isDetailed
                rail={{
                  lane: selectMeanderLane(index),
                  tone: selectMomentTone(selectTodoMoment(todo.dueDate, today)),
                  stretch: selectMeanderStretch(index, group.todos.length + group.awaited.length),
                }}
              />
            ))}
            {group.awaited.map((commitment, index) => {
              const headline = selectCommitmentHeadline(
                commitment,
                buildPageNamer(commitment.pageTitles),
              );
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
                    stretch: selectMeanderStretch(
                      position,
                      group.todos.length + group.awaited.length,
                    ),
                  }}
                  onLongPress={() => {
                    openActionSheet({
                      title: commitment.title,
                      subject: { kind: 'commitment', path: commitment.path },
                      actions: selectSheetActions({
                        path: commitment.path,
                        onOpen: () => void navigate(href),
                      }),
                    });
                  }}
                />
              );
            })}
            {group.isEmpty ? (
              <li className="border-b border-line last:border-b-0">
                <p className="m-0 px-3 py-3 text-body-sm text-ink-muted">
                  {t('todo.topic.nothing-open')}
                </p>
              </li>
            ) : null}
          </ListGroup>
        ))}
      </ListCard>
    </div>
  );
}
