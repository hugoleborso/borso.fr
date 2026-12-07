import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageTitle } from '../atoms/PageTitle';
import { QueryState } from '../molecules/QueryState';
import { SegmentedFilter } from '../molecules/SegmentedFilter';
import { toIsoDay } from '../../lib/calendar-day.utils';
import { useTodos } from '../../lib/queries/todos.queries';
import { useTopics } from '../../lib/queries/topics.queries';
import { mergeTodoLists } from './todo-list.core';
import { TodoMoments } from './TodoMoments';
import { TodoQuickAdd } from './TodoQuickAdd';
import { TodoTopics, type TodoViewProps } from './TodoTopics';

type TodoView = 'moment' | 'topic';

const TODO_VIEWS: readonly TodoView[] = ['moment', 'topic'];

const VIEW_LABEL_KEY = { moment: 'todo.view.moment', topic: 'todo.view.topic' } as const;

const VIEW_BODY: Readonly<Record<TodoView, (props: TodoViewProps) => JSX.Element>> = {
  moment: TodoMoments,
  topic: TodoTopics,
};

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function TodoBoard(): JSX.Element {
  const { t } = useTranslation();
  const [view, setView] = useState<TodoView>('moment');
  const mainTodos = useTodos('main');
  const workTodos = useTodos('work');
  const topics = useTopics();
  const today = toIsoDay(new Date());
  const todos = mergeTodoLists(mainTodos.data?.items ?? [], workTodos.data?.items ?? []);
  const topicList = topics.data?.topics ?? [];
  const ViewBody = VIEW_BODY[view];
  const missingLists = [
    { name: 'main', query: mainTodos },
    { name: 'work', query: workTodos },
  ].filter(({ query }) => query.data === undefined);
  const isLoading = missingLists.some(({ query }) => query.isPending);
  const failedLists = missingLists.filter(({ query }) => !query.isPending);
  const isTopicMissing = view === 'topic' && topics.data === undefined;
  return (
    <div className="flex flex-col h-[calc(100svh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]">
      <PageTitle hasMark>{t('todo.title')}</PageTitle>
      <SegmentedFilter
        label={t('todo.view.label')}
        options={TODO_VIEWS.map((value) => ({ value, label: t(VIEW_LABEL_KEY[value]) }))}
        selected={view}
        onSelected={setView}
      />
      <div
        data-todo-list=""
        className="flex flex-col gap-3 min-h-0 flex-1 mt-3 pb-20 overflow-y-auto overscroll-contain"
      >
        {failedLists.map(({ name, query }) => (
          <QueryState key={name} isPending={false} onRetry={() => void query.refetch()} />
        ))}
        {isLoading ? (
          <QueryState isPending onRetry={() => undefined} />
        ) : isTopicMissing ? (
          <QueryState isPending={topics.isPending} onRetry={() => void topics.refetch()} />
        ) : (
          <ViewBody
            todos={todos}
            topics={topicList}
            isSorted={topicList.length > 0 || topics.data?.generatedAt !== null}
            today={today}
          />
        )}
      </div>
      <TodoQuickAdd list="main" placeholder={t('todo.add.placeholder')} />
    </div>
  );
}
