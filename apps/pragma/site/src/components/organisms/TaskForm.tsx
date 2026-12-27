/** @Feature tasks */

import { TASK_NOTES_MAX_LENGTH, TASK_TITLE_MAX_LENGTH } from '@domain/input-limits.core';
import { TASK_STATUSES, type TaskStatus } from '@domain/task-status.core';
import { useForm } from '@tanstack/react-form';
import { type JSX, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AutoGrowTextarea } from '../atoms/AutoGrowTextarea';
import { Button } from '../atoms/Button';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon, type IconName } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { Avatar } from '../atoms/Avatar';
import { memberInitial } from '../atoms/member-palette.utils';
import { RecordName } from '../atoms/RecordName';
import { Sheet } from '../molecules/Sheet';
import { Select } from '../atoms/Select';
import {
  closeTaskDraft,
  linkedIdFromValue,
  nameTaskSent,
  refuseTaskDraft,
  type OpenedTask,
  resumeTaskDraft,
  TASK_STATUS_LABEL_KEY,
  type TaskDraft,
  type TaskFormShape,
} from '../../routes/band/band-tasks.core';
import { indexRows, keepIfStillThere } from '../../lib/found-row.utils';
import { createSheetDraftStore } from '../../lib/sheet-draft.store';

export type TaskFormValues = TaskFormShape;

export interface TaskFormProps extends OpenedTask {
  readonly draftKey: string;
  readonly isEditing: boolean;
  readonly members:
    | readonly {
        readonly id: string;
        readonly firstName: string;
        readonly color: string;
      }[]
    | undefined;
  readonly songs: readonly { readonly id: string; readonly title: string }[] | undefined;
  readonly sessions: readonly { readonly id: string; readonly label: string }[] | undefined;
  readonly onSubmit: (values: TaskFormValues, seen: OpenedTask['seen']) => Promise<void>;
  readonly onClose: () => void;
}

const LABEL_CLASS = 'text-label tracking-wider uppercase text-ink-soft font-medium';
const FIELD_CLASS = 'flex min-w-0 flex-col gap-1 low-phone:gap-0';
const INLINE_LABEL_CLASS = 'hidden min-h-11 items-center pr-1 [@media(height<41rem)]:flex';
const NO_LINK_VALUE = '';
const TASK_STATUS_ICON = {
  todo: 'tasks',
  doing: 'play',
  done: 'check',
} as const satisfies Readonly<Record<TaskStatus, IconName>>;
const NOTES_ROWS = 2;

const useTaskDraft = createSheetDraftStore<TaskDraft>();

// @FollowsBlueprint organism-form
export function TaskForm(props: TaskFormProps): JSX.Element {
  const { t } = useTranslation();
  const { members, songs, sessions } = props;
  const membersById = indexRows(members);
  const songsById = indexRows(songs);
  const sessionsById = indexRows(sessions);
  const kept = useTaskDraft(props.draftKey);
  const savedValues = useRef<TaskFormValues | null>(null);
  const [opened] = useState(() => resumeTaskDraft(kept.draft, props));
  const seenNow = useRef(opened.seen);
  const form = useForm({
    defaultValues: opened.values,
    onSubmit: async ({ value }) => {
      const seen = seenNow.current;
      const submitted = {
        ...value,
        assigneeId: keepIfStillThere(membersById, value.assigneeId),
        songId: keepIfStillThere(songsById, value.songId),
        sessionId: keepIfStillThere(sessionsById, value.sessionId),
      };
      const sent = { values: value, seen: nameTaskSent(seen, submitted), isRefused: false };
      seenNow.current = sent.seen;
      kept.keep(sent);
      await props.onSubmit(submitted, seen).catch((error: unknown) => {
        seenNow.current = seen;
        kept.revise((draft) => refuseTaskDraft(draft, sent, seen));
        throw error;
      });
      savedValues.current = value;
      const isAsSent = form.state.values === value;
      kept.settle(sent, isAsSent ? sent : { ...sent, values: form.state.values });
    },
  });

  const closeKeepingDraft = (): void => {
    const isUnsaved = form.state.isDirty && form.state.values !== savedValues.current;
    if (isUnsaved) kept.keep(closeTaskDraft(seenNow.current, form.state.values, kept.draft));
    props.onClose();
  };

  const sheetTitle = t(props.isEditing ? 'tasks.editTitle' : 'tasks.newTitle');

  return (
    <Sheet
      title={sheetTitle}
      label={sheetTitle}
      onClose={closeKeepingDraft}
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit().catch(() => undefined);
      }}
      footer={
        <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
          {([canSubmit, isSubmitting]) => (
            <Button
              icon="check"
              type="submit"
              variant="primary"
              disabled={!canSubmit || isSubmitting}
            >
              {t('common.save')}
            </Button>
          )}
        </form.Subscribe>
      }
    >
      <div
        data-fits-sheet
        className="flex min-h-0 flex-col gap-2 [@media(height<41rem)]:gap-1 low-phone:gap-0.5"
      >
        <div className={FIELD_CLASS}>
          <label className={LABEL_CLASS} htmlFor="task-title">
            {t('tasks.titleField')}
          </label>
          <form.Field name="title">
            {(field) => (
              <Input
                id="task-title"
                type="text"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                required
                maxLength={TASK_TITLE_MAX_LENGTH}
              />
            )}
          </form.Field>
        </div>
        <div
          className={composeClassName(
            FIELD_CLASS,
            'min-h-20 shrink! [@media(height<41rem)]:min-h-14',
          )}
        >
          <span className={composeClassName(LABEL_CLASS, '[@media(height<41rem)]:hidden')}>
            {t('tasks.assignee')}
          </span>
          <form.Field name="assigneeId">
            {(field) => (
              <ul
                aria-label={t('tasks.assignee')}
                // eslint-disable-next-line borso/no-vertical-scroll-container -- the members, the one list of the sheet, whose fields stay in place
                className="m-0 flex min-h-0 list-none flex-wrap gap-1 overflow-y-auto p-0"
              >
                <li
                  aria-hidden="true"
                  className={composeClassName(LABEL_CLASS, INLINE_LABEL_CLASS)}
                >
                  {t('tasks.assignee')}
                </li>
                <li>
                  <Chip
                    pressed={keepIfStillThere(membersById, field.state.value) === null}
                    onPress={() => field.handleChange(null)}
                  >
                    <Icon name="members" />
                    {t('tasks.unassigned')}
                  </Chip>
                </li>
                {members?.map((member) => (
                  <li key={member.id} className="max-w-full">
                    <Chip
                      pressed={field.state.value === member.id}
                      onPress={() => field.handleChange(member.id)}
                      className="max-w-full py-1.5 text-left leading-tight wrap-anywhere whitespace-normal"
                    >
                      <Avatar
                        size="xs"
                        aria-hidden="true"
                        initials={memberInitial(member.firstName)}
                        color={member.color}
                      />
                      <RecordName name={member.firstName} keptLines="one" />
                    </Chip>
                  </li>
                ))}
              </ul>
            )}
          </form.Field>
        </div>
        <div
          className={composeClassName(
            FIELD_CLASS,
            '[@media(height<41rem)]:flex-row [@media(height<41rem)]:items-center [@media(height<41rem)]:gap-2',
          )}
        >
          <span className={LABEL_CLASS}>{t('tasks.status')}</span>
          <form.Field name="status">
            {(field) => (
              <div className="flex flex-wrap gap-1" role="group">
                {TASK_STATUSES.map((status) => (
                  <Chip
                    key={status}
                    pressed={field.state.value === status}
                    onPress={() => field.handleChange(status)}
                  >
                    <Icon name={TASK_STATUS_ICON[status]} />
                    {t(TASK_STATUS_LABEL_KEY[status])}
                  </Chip>
                ))}
              </div>
            )}
          </form.Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {songs === undefined ? null : (
            <div className={FIELD_CLASS}>
              <label className={LABEL_CLASS} htmlFor="task-song">
                {t('tasks.linkedSong')}
              </label>
              <form.Field name="songId">
                {(field) => (
                  <Select
                    id="task-song"
                    value={keepIfStillThere(songsById, field.state.value) ?? NO_LINK_VALUE}
                    options={[
                      { value: NO_LINK_VALUE, label: t('tasks.noSong') },
                      ...songs.map((song) => ({ value: song.id, label: song.title })),
                    ]}
                    onSelect={(songId) => field.handleChange(linkedIdFromValue(songId))}
                  />
                )}
              </form.Field>
            </div>
          )}
          {sessions === undefined ? null : (
            <div className={FIELD_CLASS}>
              <label className={LABEL_CLASS} htmlFor="task-session">
                {t('tasks.linkedSession')}
              </label>
              <form.Field name="sessionId">
                {(field) => (
                  <Select
                    id="task-session"
                    value={keepIfStillThere(sessionsById, field.state.value) ?? NO_LINK_VALUE}
                    options={[
                      { value: NO_LINK_VALUE, label: t('tasks.noSession') },
                      ...sessions.map((session) => ({
                        value: session.id,
                        label: session.label,
                      })),
                    ]}
                    onSelect={(sessionId) => field.handleChange(linkedIdFromValue(sessionId))}
                  />
                )}
              </form.Field>
            </div>
          )}
        </div>
        <div className="grid shrink-999 grid-cols-[auto_1fr] gap-3 [@media(height<41rem)]:min-h-16">
          <div className={FIELD_CLASS}>
            <label className={LABEL_CLASS} htmlFor="task-due">
              {t('tasks.dueDate')}
            </label>
            <form.Field name="dueDate">
              {(field) => (
                <Input
                  id="task-due"
                  type="date"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
              )}
            </form.Field>
          </div>
          <div className={composeClassName(FIELD_CLASS, '[@media(height<41rem)]:min-h-16')}>
            <label className={LABEL_CLASS} htmlFor="task-notes">
              {t('tasks.notes')}
            </label>
            <form.Field name="notes">
              {(field) => (
                <AutoGrowTextarea
                  id="task-notes"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  maxLength={TASK_NOTES_MAX_LENGTH}
                  rows={NOTES_ROWS}
                  className="font-display italic [@media(height<41rem)]:min-h-11"
                />
              )}
            </form.Field>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
