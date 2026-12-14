import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockLabel } from '../atoms/BlockLabel';
import { Card } from '../atoms/Card';
import { QueryState } from '../molecules/QueryState';
import { toIsoDay } from '../../lib/calendar-day.utils';
import { useDayPlan } from '../../lib/queries/day-plan.queries';
import { useTodos } from '../../lib/queries/todos.queries';
import { selectDayTodos } from './day-plan.core';
import { ListedTodoRow } from './ListedTodoRow';
import { selectMeanderLane, selectMeanderStretch } from './today-agenda.core';
import { mergeTodoLists } from './todo-list.core';

const EMPTY_LINE_CLASS_NAME = 'm-0 py-3 text-body-sm text-ink-muted';

// @FollowsBlueprint organism-query-owning
export function DayTodos(): JSX.Element {
  const { t } = useTranslation();
  const dayPlan = useDayPlan();
  const todos = useTodos('main');
  const today = toIsoDay(new Date());
  if (dayPlan.data === undefined) {
    return <QueryState isPending={dayPlan.isPending} onRetry={() => void dayPlan.refetch()} />;
  }
  const { plan } = dayPlan.data;
  if (plan === null) return <p className={EMPTY_LINE_CLASS_NAME}>{t('today.todos.no-plan')}</p>;
  if (todos.data === undefined) {
    return <QueryState isPending={todos.isPending} onRetry={() => void todos.refetch()} />;
  }
  const dayTodos = selectDayTodos(plan.todoIds, mergeTodoLists(todos.data.items, []));
  if (dayTodos.length === 0) {
    return <p className={EMPTY_LINE_CLASS_NAME}>{t('today.todos.none-picked')}</p>;
  }
  return (
    <section>
      <BlockLabel>{t('today.todos.label', { count: dayTodos.length })}</BlockLabel>
      <Card padding="none" className="overflow-hidden">
        <ul className="m-0 p-0 list-none *:px-1">
          {dayTodos.map((todo, index) => (
            <ListedTodoRow
              key={todo.id}
              todo={todo}
              today={today}
              isDetailed={false}
              rail={{
                lane: selectMeanderLane(index),
                tone: 'now',
                stretch: selectMeanderStretch(index, dayTodos.length),
              }}
            />
          ))}
        </ul>
      </Card>
    </section>
  );
}
