import { useForm, useSelector } from '@tanstack/react-form';
import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { listPresent } from '../../lib/optional.utils';
import { useCreateEdition } from '../../lib/queries/editions';
import type { RaceEditionDto } from '../../lib/race.types';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { Show } from '../atoms/Show';
import { CardHeader } from '../atoms/CardHeader';
import { type AdminErrorMessage, selectEditionWriteError } from './admin-errors.core';
import {
  buildCreateEditionPayload,
  buildCreateFormDefaults,
  editionFormValuesSchema,
  selectScheduleErrorKey,
} from './edition-form.core';
import { EditionFormFields } from './EditionFormFields';
import { useEndFollowingStart } from './end-following-start.hook';
import { useGpxFile } from './useGpxFile';

const ID_PREFIX = 'create';

export type SetupView = 'current' | 'new';

interface CreateEditionFormProps {
  readonly currentEdition: RaceEditionDto | null;
  readonly titleKey: 'admin.setup.create-title' | 'admin.setup.create-another-title';
  readonly now: Date;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
  readonly onViewChange: (view: SetupView) => void;
}

/**
 * @Blueprint organism-form
 * @BlueprintName Organism Form
 * @BlueprintUsage Use for a screen region that collects fields and writes them through a mutation.
 * @BlueprintDescription Holds one `useForm` whose `defaultValues`, `validators` and payload all come from `edition-form.core.ts`, so the schema, the starting values and the request body are pure and tested away from React. Field values are read with `useSelector` rather than mirrored into `useState`, the submit handler calls `mutateAsync` directly instead of watching a flag in an effect, and a rejected write becomes a translation key through `selectEditionWriteError`.
 */
export function CreateEditionForm({
  currentEdition,
  titleKey,
  now,
  onFailureChange,
  onViewChange,
}: CreateEditionFormProps) {
  const { t } = useTranslation();
  const gpx = useGpxFile();
  const createEdition = useCreateEdition();
  const endFollowingStart = useEndFollowingStart();

  const form = useForm({
    defaultValues: buildCreateFormDefaults(currentEdition, now),
    validators: { onChange: editionFormValuesSchema },
    onSubmit: async ({ value, formApi }) => {
      onFailureChange(null);
      onViewChange('new');
      const read = await gpx.readRequired();
      gpx.reportError(read.errorKey);
      for (const xml of listPresent(read.xml)) {
        await createEdition
          .mutateAsync(buildCreateEditionPayload(value, xml))
          .then(() => {
            gpx.pickFile(null);
            formApi.reset();
            if (currentEdition === null) onViewChange('current');
          })
          .catch((error: unknown) => {
            onFailureChange(selectEditionWriteError(error));
          });
      }
    },
  });
  const values = useSelector(form.store, (state) => state.values);

  return (
    <Card label={t(titleKey)}>
      <Show when={currentEdition === null}>
        <CardHeader title={t(titleKey)} />
      </Show>
      <form
        className="flex flex-col gap-2 px-3 py-2 short:grid short:grid-flow-dense short:grid-cols-[minmax(0,1fr)_104px] short:gap-1.5 short:py-1 sm:gap-3 sm:px-5 sm:py-3"
        onChange={() => {
          onViewChange('new');
        }}
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <EditionFormFields
          idPrefix={ID_PREFIX}
          slug={{
            value: values.slug,
            onValueChange: (next) => {
              form.setFieldValue('slug', next);
            },
            onBlur: () => {
              void form.validateField('slug', 'blur');
            },
          }}
          displayName={{
            value: values.displayName,
            onValueChange: (next) => {
              form.setFieldValue('displayName', next);
            },
            onBlur: () => {
              void form.validateField('displayName', 'blur');
            },
          }}
          startsAt={{
            value: values.startsAt,
            onValueChange: (next) => {
              form.setFieldValue('endsAt', endFollowingStart.followStart(values, next));
              form.setFieldValue('startsAt', next);
            },
            onBlur: () => {
              endFollowingStart.releaseStart();
              void form.validateField('startsAt', 'blur');
            },
          }}
          endsAt={{
            value: values.endsAt,
            onValueChange: (next) => {
              endFollowingStart.releaseStart();
              form.setFieldValue('endsAt', next);
            },
            onBlur: () => {
              void form.validateField('endsAt', 'blur');
            },
          }}
          intervalMinutes={{
            value: values.intervalMinutes,
            onValueChange: (next) => {
              form.setFieldValue('intervalMinutes', next);
            },
            onBlur: () => {
              void form.validateField('intervalMinutes', 'blur');
            },
          }}
          scheduleErrorKey={selectScheduleErrorKey(values.startsAt, values.endsAt)}
          isSlugLocked={false}
          gpxLabel={t('admin.setup.gpx')}
          gpxFile={gpx.file}
          onGpxFileChange={gpx.pickFile}
          isGpxRequired
          gpxErrorKey={gpx.errorKey}
        />
        <div className="flex flex-wrap items-center gap-2 short:items-end short:**:[button]:px-2 short:**:[button]:py-1 short:**:[button]:leading-tight">
          <Button type="submit" variant="primary" disabled={createEdition.isPending}>
            {t(
              selectLabel(
                createEdition.isPending,
                'admin.setup.creating',
                'admin.setup.create-action',
              ),
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
}
