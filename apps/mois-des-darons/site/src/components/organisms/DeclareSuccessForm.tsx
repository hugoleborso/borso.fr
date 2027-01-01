/** @Feature successes */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { type Success, useDeclareSuccess } from '../../lib/queries/successes.queries';
import { pickOpenChoice, type TaskChoice } from '../../lib/task-choice.core';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Icon, type IconName } from '../atoms/Icon';
import { PageBody } from '../atoms/PageBody';
import { Panel } from '../atoms/Panel';
import { PosterBand } from '../atoms/PosterBand';
import { selectTaskTitleFit, type TaskTitleFit } from '../atoms/task-title.core';
import { CheckboxField } from '../molecules/CheckboxField';
import { PageHeader } from '../molecules/PageHeader';
import { PhotoField } from '../molecules/PhotoField';
import { TaskChoiceRow } from '../molecules/TaskChoiceRow';
import {
  changePhoto,
  EMPTY_DECLARATION_VALUES,
  selectSubmitLook,
} from './declare-success-form.core';

const CHECK_WIDTH = 3;

const CLASS_BY_TITLE_FIT: Readonly<Record<TaskTitleFit, string>> = {
  short: 'text-3xl leading-tight lg:text-4xl lg:leading-tight',
  long: 'text-[length:var(--long-title-size)] leading-tight lg:text-3xl lg:leading-tight',
};

const SUBMIT_LOOKS = {
  ready: { icon: 'done', key: 'declare.submit' },
  sending: { icon: 'done', key: 'declare.sending' },
  failed: { icon: 'retry', key: 'common.retry' },
} as const satisfies Readonly<Record<string, { icon: IconName; key: string }>>;

interface DeclareSuccessFormProps {
  readonly choices: readonly TaskChoice[];
  readonly taskId: string | null;
  readonly onPick: (taskId: string | null) => void;
  readonly onDeclared: (success: Success) => void;
}

// @FollowsBlueprint organism-form
export function DeclareSuccessForm({
  choices,
  taskId,
  onPick,
  onDeclared,
}: DeclareSuccessFormProps) {
  const { t } = useTranslation();
  const declareSuccess = useDeclareSuccess();
  const picked = pickOpenChoice(choices, taskId);
  const form = useForm({
    defaultValues: EMPTY_DECLARATION_VALUES,
    onSubmit: ({ value }) => {
      if (picked === null) return;
      declareSuccess.mutate({ taskId: picked.id, ...value }, { onSuccess: onDeclared });
    },
  });
  const values = useSelector(form.store, (state) => state.values);
  const isPending = useIsSending(
    declareSuccess.sends,
    picked === null ? null : { taskId: picked.id },
  );
  const submitLook = SUBMIT_LOOKS[selectSubmitLook(isPending, declareSuccess.error)];

  const pick = (pickedId: string | null) => {
    declareSuccess.reset();
    onPick(pickedId);
  };

  return (
    <PageBody>
      <form
        noValidate
        className="flex flex-auto flex-col lg:grid lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)] lg:gap-8"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <section className={clsx(picked === null ? null : 'hidden lg:block')}>
          <PageHeader title={t('screen.declare')} />
          <ul>
            {choices.map((choice) => (
              <TaskChoiceRow
                key={choice.id}
                choice={choice}
                isPicked={choice.id === picked?.id}
                onPick={pick}
              />
            ))}
          </ul>
        </section>
        <section
          className={clsx(
            'min-w-0 flex-[1_1_0] flex-col lg:sticky lg:top-6 lg:flex lg:h-[calc(100svh-8.5rem)] lg:max-h-180 lg:pt-6',
            picked === null ? 'hidden' : 'flex',
            values.photo === null
              ? 'min-h-[calc(30rem-var(--shell-shortage)*0.55)]'
              : 'min-h-[calc(31.5rem-var(--shell-shortage)*0.55)]',
          )}
        >
          <div className="flex shrink-0 items-start pt-3 pr-5 pl-2 lg:min-h-14 lg:px-0 lg:pt-0">
            <span className="lg:hidden">
              <Button
                variant="bare"
                size="icon"
                aria-label={t('common.back')}
                title={t('common.back')}
                onClick={() => {
                  pick(null);
                }}
              >
                <Icon name="back" className="size-8" />
              </Button>
            </span>
            <h2
              className={clsx(
                'line-clamp-3 min-w-0 flex-1 pt-1 font-display wrap-break-word lg:line-clamp-none lg:pt-0',
                CLASS_BY_TITLE_FIT[selectTaskTitleFit(picked?.title ?? '')],
              )}
            >
              {picked?.title}
            </h2>
          </div>
          <PosterBand size="panel">
            {picked === null ? (
              <Icon name="done" className="size-32 lg:size-44" strokeWidth={CHECK_WIDTH} />
            ) : (
              <>
                <span aria-hidden="true">{picked.points}</span>
                <span className="sr-only">{t('declare.points', { count: picked.points })}</span>
              </>
            )}
          </PosterBand>
          {picked === null ? null : (
            <Panel>
              <PhotoField
                photo={values.photo}
                isDisabled={isPending}
                onPhotoChange={(photo) => {
                  const changed = changePhoto(values, photo);
                  form.setFieldValue('photo', changed.photo);
                  form.setFieldValue('isProofAdminsOnly', changed.isProofAdminsOnly);
                }}
              />
              {values.photo === null ? null : (
                <CheckboxField
                  label={t('declare.admins-only')}
                  isChecked={values.isProofAdminsOnly}
                  isDisabled={isPending}
                  onChange={(isTicked) => {
                    form.setFieldValue('isProofAdminsOnly', isTicked);
                  }}
                />
              )}
              <FailureNote failure={declareSuccess.error} />
              <Button type="submit" size="lg" disabled={isPending}>
                <Icon name={submitLook.icon} strokeWidth={CHECK_WIDTH} />
                {t(submitLook.key)}
              </Button>
            </Panel>
          )}
        </section>
      </form>
    </PageBody>
  );
}
