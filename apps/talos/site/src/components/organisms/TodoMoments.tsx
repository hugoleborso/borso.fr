import type { ParseKeys } from 'i18next';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockLabel } from '../atoms/BlockLabel';
import { Card } from '../atoms/Card';
import type { TodoViewProps } from './TodoTopics';
import { ListedTodoRow } from './ListedTodoRow';
import {
  selectMeanderLane,
  selectMeanderStretch,
  selectMomentTone,
  type TodoMoment,
} from './today-agenda.core';
import { groupTodosByMoment } from './todo-moments.core';

const MOMENT_LABEL_KEY: Readonly<Record<TodoMoment, ParseKeys>> = {
  today: 'todo.moment.today',
  week: 'todo.moment.week',
  later: 'todo.moment.later',
  undated: 'todo.moment.undated',
};

// @FollowsBlueprint organism-presentational
export function TodoMoments({ todos, topics, today }: TodoViewProps): JSX.Element {
  const { t } = useTranslation();
  const groups = groupTodosByMoment(todos, today);
  const topicTitles = new Map(topics.map((topic) => [topic.page, topic.title]));
  if (groups.length === 0) {
    return <p className="m-0 py-3 text-body-sm text-ink-muted">{t('todo.empty')}</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <section key={group.moment} data-moment={group.moment}>
          <BlockLabel>
            {t(MOMENT_LABEL_KEY[group.moment])}
            <span className="font-normal tabular-nums">{group.openCount}</span>
          </BlockLabel>
          <Card padding="none" className="overflow-hidden">
            <ul className="m-0 p-0 list-none *:px-1">
              {group.todos.map((todo, index) => (
                <ListedTodoRow
                  key={`${todo.list}:${todo.id}`}
                  todo={todo}
                  today={today}
                  isDetailed
                  topicTitle={
                    todo.topic === undefined ? null : (topicTitles.get(todo.topic) ?? null)
                  }
                  rail={{
                    lane: selectMeanderLane(index),
                    tone: selectMomentTone(group.moment),
                    stretch: selectMeanderStretch(index, group.todos.length),
                  }}
                />
              ))}
            </ul>
          </Card>
        </section>
      ))}
    </div>
  );
}
