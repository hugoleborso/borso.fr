import { useForm } from '@borso/shared/form/form';
import { todoTextSchema } from '@domain/todo.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { buildTodoEdit, type TodoDraft } from './todo-form.core';

export interface TodoEditFormProps {
  readonly text: string;
  readonly dueDate?: string;
  readonly refusedDraft: TodoDraft | null;
  readonly onSave: (patch: { text?: string; dueDate?: string | null }, draft: TodoDraft) => void;
  readonly onCancel: () => void;
}

// @FollowsBlueprint organism-form
export function TodoEditForm({
  text,
  dueDate,
  refusedDraft,
  onSave,
  onCancel,
}: TodoEditFormProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: refusedDraft ?? { text, dueDate: dueDate ?? '' },
    onSubmit: ({ value }) => {
      onSave(buildTodoEdit({ text, dueDate }, value), value);
    },
  });
  return (
    <li className="py-3 short:py-2 with-offer:short:py-0.5 border-b border-line last:border-b-0">
      <form
        className="flex flex-col gap-2 px-2"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="text" validators={{ onChange: todoTextSchema }}>
          {(field) => (
            <Input
              aria-label={t('todo.row.text-label')}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          )}
        </form.Field>
        <div className="flex flex-col gap-2 short:flex-row short:flex-wrap short:gap-1.5">
          <div className="min-w-0 short:grow short:basis-30">
            <form.Field name="dueDate">
              {(field) => (
                <Input
                  type="date"
                  aria-label={t('todo.add.due-label')}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  className="w-full"
                />
              )}
            </form.Field>
          </div>
          <div className="flex justify-end gap-2 short:gap-1 short:ml-auto">
            <Button variant="quiet" className="short:px-2" onClick={onCancel}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" className="short:px-2">
              {t('common.save')}
            </Button>
          </div>
        </div>
      </form>
    </li>
  );
}
