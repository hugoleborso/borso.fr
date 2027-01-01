import type { TodoListName } from '@domain/todo-list.core';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { Checkbox } from '../atoms/Checkbox';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { ScreenFrame } from '../atoms/ScreenFrame';
import { EmptyState } from '../molecules/EmptyState';
import { LongText } from '../molecules/LongText';
import { QueryState } from '../molecules/QueryState';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { useBackNavigation } from '../../lib/back-navigation.hook';
import {
  addDaysToIsoDay,
  DISPLAY_LOCALE,
  formatShortDay,
  toIsoDay,
} from '../../lib/calendar-day.utils';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';
import { useDeleteTodo, useTodos, useUpdateTodo } from '../../lib/queries/todos.queries';
import { buildTodoHref, buildTodoListHref } from '../../lib/wikilinks.core';
import { CommitmentWithSources } from './CommitmentWithSources';
import { SourceList } from './SourceList';
import type { TodoDraft } from './todo-form.core';
import { TodoEditForm } from './TodoEditForm';
import {
  describeDue,
  selectDueIcon,
  selectDueStatus,
  selectDueTone,
  selectTitleNeighbour,
} from './todo-list.core';

const TITLE_ROOM_CLASS_NAME = {
  commitment: 'max-h-[clamp(3rem,calc(var(--screen-frame-height)-24rem),9rem)]',
  source: 'max-h-[max(3rem,calc(var(--screen-frame-height)-19rem))]',
  none: 'max-h-[max(3rem,calc(var(--screen-frame-height)-12.5rem))]',
} as const;

export interface TodoDetailProps {
  readonly id: string;
  readonly list: TodoListName;
}

// @FollowsBlueprint organism-mutation-panel
export function TodoDetail({ id, list }: TodoDetailProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const goBack = useBackNavigation(buildTodoListHref(list));
  const todos = useTodos(list);
  const updateTodo = useUpdateTodo(list);
  const editTodo = useUpdateTodo(list);
  const deleteTodo = useDeleteTodo(list);
  const [isEditing, setIsEditing] = useState(false);
  const [refusedDraft, setRefusedDraft] = useState<TodoDraft | null>(null);
  const todo = todos.data?.items.find((candidate) => candidate.id === id);
  const press = usePressGesture({
    onLongPress: () => {
      if (todo !== undefined)
        openActionSheet({ title: todo.text, subject: { kind: 'todo', list } });
    },
  });
  const today = toIsoDay(new Date());
  const status = selectDueStatus(
    { done: todo?.done ?? false, dueDate: todo?.dueDate },
    today,
    addDaysToIsoDay(today, 1),
  );
  const dueLabel = describeDue(
    todo?.dueDate,
    status,
    (key, date) => t(key, { date }),
    (isoDay) => formatShortDay(isoDay, DISPLAY_LOCALE),
  );

  return (
    <ScreenFrame className="gap-3 pt-2 pb-3 short:gap-2 short:pt-0 with-offer:short:gap-1">
      <div className="flex items-center -ml-3">
        <Button variant="quiet" size="icon" aria-label={t('brain.page.back')} onClick={goBack}>
          <Icon name="back" size={22} />
        </Button>
      </div>
      {todos.data === undefined ? (
        <QueryState isPending={todos.isPending} onRetry={() => void todos.refetch()} />
      ) : null}
      {todos.data !== undefined && todo === undefined ? (
        <EmptyState icon="todo" label={t('todo.detail.not-found')} />
      ) : null}
      {todo === undefined ? null : (
        <>
          <Card padding="none" className="px-2 shrink-0">
            {isEditing ? (
              <ul className="m-0 p-0 list-none">
                <TodoEditForm
                  text={todo.storedText}
                  dueDate={todo.dueDate}
                  refusedDraft={refusedDraft}
                  onCancel={() => {
                    setIsEditing(false);
                    setRefusedDraft(null);
                  }}
                  onSave={(patch, draft) => {
                    setIsEditing(false);
                    setRefusedDraft(null);
                    editTodo.mutate(
                      { id: todo.id, ...patch },
                      {
                        onSuccess: (savedTodo) => {
                          void navigate(buildTodoHref(savedTodo.id, list), { replace: true });
                        },
                        onError: () => {
                          setRefusedDraft(draft);
                          setIsEditing(true);
                        },
                      },
                    );
                  }}
                />
              </ul>
            ) : (
              <div
                {...press.handlers}
                className={composeClassName('flex items-start gap-1 py-1', PRESSABLE_CLASS_NAME)}
              >
                <Checkbox
                  isChecked={todo.done}
                  label={t('todo.row.toggle', { text: todo.text })}
                  onToggle={() => updateTodo.mutate({ id: todo.id, done: !todo.done })}
                />
                <div className="min-w-0 flex-1 py-2.5 pr-2">
                  <div
                    className={composeClassName(
                      'flex flex-col',
                      TITLE_ROOM_CLASS_NAME[selectTitleNeighbour(todo)],
                    )}
                  >
                    <LongText
                      title={todo.text}
                      titleLine={
                        <h1
                          className={composeClassName(
                            'm-0 text-heading in-data-text-viewer:text-reading wrap-anywhere',
                            todo.done ? 'text-ink-muted line-through' : 'text-ink',
                          )}
                        >
                          {todo.text}
                        </h1>
                      }
                    />
                  </div>
                  {dueLabel === null ? null : (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <Chip tone={todo.done ? 'neutral' : selectDueTone(status)}>
                        <Icon name={selectDueIcon(status)} size={13} />
                        {dueLabel}
                      </Chip>
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="flex gap-2 px-2 pb-3 pt-1 short:pb-1 with-offer:short:py-0 border-t border-line">
              <Button variant="quiet" onClick={() => setIsEditing(true)} disabled={isEditing}>
                <Icon name="edit" size={18} />
                {t('common.edit')}
              </Button>
              <Button
                variant="quiet"
                className="text-danger"
                onClick={() => {
                  deleteTodo.mutate({ id: todo.id });
                  goBack();
                }}
              >
                <Icon name="remove" size={18} />
                {t('todo.row.delete')}
              </Button>
            </div>
          </Card>
          {todo.commitment === undefined ? (
            todo.source === undefined ? null : (
              <section aria-label={t('detail.sources')} className="flex flex-col min-h-0">
                <SourceList sources={[todo.source]} pageTitles={todo.pageTitles} />
              </section>
            )
          ) : (
            <CommitmentWithSources
              path={todo.commitment}
              ownSource={todo.source}
              ownTitles={todo.pageTitles}
            />
          )}
        </>
      )}
    </ScreenFrame>
  );
}
