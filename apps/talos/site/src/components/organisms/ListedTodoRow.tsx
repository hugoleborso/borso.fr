import type { ParseKeys } from 'i18next';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ChipTone } from '../atoms/chip.variants';
import type { MeanderRailProps } from '../atoms/MeanderRail';
import { TodoRow, type TodoRowNote, type TodoRowTag } from '../molecules/TodoRow';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { addDaysToIsoDay, DISPLAY_LOCALE, formatShortDay } from '../../lib/calendar-day.utils';
import { type NamedTodo, useDeleteTodo, useUpdateTodo } from '../../lib/queries/todos.queries';
import { buildTodoHref } from '../../lib/wikilinks.core';
import { selectTodoEmphasis } from './today-agenda.core';
import type { TodoDraft } from './todo-form.core';
import { TodoEditForm } from './TodoEditForm';
import {
  describeDue,
  type ListedTodo,
  projectTodoRowDetails,
  selectDueIcon,
  selectDueStatus,
  selectDueTone,
  type TodoTag,
} from './todo-list.core';

export interface ListedTodoRowProps {
  readonly todo: ListedTodo<NamedTodo>;
  readonly today: string;
  readonly isDetailed: boolean;
  readonly rail?: MeanderRailProps;
  readonly topicTitle?: string | null;
}

const TAG_LABEL_KEY: Readonly<Record<TodoTag, ParseKeys>> = {
  work: 'todo.tag.work',
  ready: 'todo.tag.ready',
};

const TAG_TONE: Readonly<Record<TodoTag, ChipTone>> = {
  work: 'outline',
  ready: 'patina',
};

function formatDay(isoDay: string): string {
  return formatShortDay(isoDay, DISPLAY_LOCALE);
}

// @FollowsBlueprint organism-mutation-panel
export function ListedTodoRow({
  todo,
  today,
  isDetailed,
  rail,
  topicTitle = null,
}: ListedTodoRowProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const updateTodo = useUpdateTodo(todo.list);
  const editTodo = useUpdateTodo(todo.list);
  const deleteTodo = useDeleteTodo(todo.list);
  const [isEditing, setIsEditing] = useState(false);
  const [refusedDraft, setRefusedDraft] = useState<TodoDraft | null>(null);
  const status = selectDueStatus(todo, today, addDaysToIsoDay(today, 1));
  const details = projectTodoRowDetails(todo, status, isDetailed);
  const toggle = (): void => {
    updateTodo.mutate({ id: todo.id, done: !todo.done });
  };
  const remove = (): void => {
    deleteTodo.mutate({ id: todo.id });
  };
  if (isEditing) {
    return (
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
              onError: () => {
                setRefusedDraft(draft);
                setIsEditing(true);
              },
            },
          );
        }}
      />
    );
  }
  const tags: TodoRowTag[] = details.tags.map((tag) => ({
    label: t(TAG_LABEL_KEY[tag]),
    tone: TAG_TONE[tag],
  }));
  const notes: TodoRowNote[] = [
    ...(details.overdueDay === null
      ? []
      : [
          {
            text: t('todo.overdue-line', { date: formatDay(details.overdueDay) }),
            tone: 'danger' as const,
          },
        ]),
    ...(topicTitle === null ? [] : [{ text: topicTitle, tone: 'muted' as const }]),
  ];
  return (
    <TodoRow
      text={todo.text}
      isDone={todo.done}
      dueLabel={
        details.chipDay === null
          ? null
          : describeDue(details.chipDay, status, (key, date) => t(key, { date }), formatDay)
      }
      dueTone={selectDueTone(status)}
      dueIcon={selectDueIcon(status)}
      emphasis={selectTodoEmphasis(status)}
      tags={tags}
      notes={notes}
      {...(rail === undefined ? {} : { rail })}
      {...(details.ready === null
        ? {}
        : {
            readyRecap: details.ready.recap,
            readyLink: { href: details.ready.link, label: t('todo.ready.open') },
          })}
      onToggle={toggle}
      onOpen={() => void navigate(buildTodoHref(todo.id, todo.list))}
      onDelete={remove}
      onLongPress={() => {
        openActionSheet({
          title: todo.text,
          subject: { kind: 'todo', list: todo.list },
          actions: [
            {
              labelKey: todo.done ? 'todo.row.uncheck' : 'todo.row.check',
              icon: todo.done ? 'undo' : 'check',
              onSelect: toggle,
            },
            { labelKey: 'common.edit', icon: 'edit', onSelect: () => setIsEditing(true) },
            { labelKey: 'todo.row.delete', icon: 'remove', onSelect: remove },
          ],
        });
      }}
    />
  );
}
