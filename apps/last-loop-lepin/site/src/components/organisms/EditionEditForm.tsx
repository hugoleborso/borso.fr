import { useForm, useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { reopenRecord } from '../../lib/changed-fields.utils';
import { formatElevationMetres, formatLocaleKilometres } from '../../lib/formatters.utils';
import { selectLabel } from '../../lib/label.utils';
import { listWhen } from '../../lib/optional.utils';
import {
  useDeleteEdition,
  useReplaceEdition,
  useTransitionEditionStatus,
} from '../../lib/queries/editions';
import type { RaceEditionDto } from '../../lib/race.types';
import { describeStoredValues } from '../../lib/stored-values.utils';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import {
  type AdminErrorMessage,
  selectEditionDeleteError,
  selectEditionWriteError,
  selectShownFailure,
} from './admin-errors.core';
import {
  buildEditFormDefaults,
  buildReplaceEditionPayload,
  editedEditionSchema,
  selectScheduleErrorKey,
  STORED_EDITION_FIELDS,
} from './edition-form.core';
import { EditionFormFields } from './EditionFormFields';
import { useEndFollowingStart } from './end-following-start.hook';
import { useGpxFile } from './useGpxFile';

const ID_PREFIX = 'setup';

interface EditionEditFormProps {
  readonly edition: RaceEditionDto;
}

// @FollowsBlueprint organism-form
export function EditionEditForm({ edition }: EditionEditFormProps) {
  const { t, i18n } = useTranslation();
  const gpx = useGpxFile();
  const [failure, setFailure] = useState<AdminErrorMessage | null>(null);
  const [storedValues, setStoredValues] = useState('');
  const replaceEdition = useReplaceEdition();
  const deleteEdition = useDeleteEdition();
  const transition = useTransitionEditionStatus();
  const endFollowingStart = useEndFollowingStart();

  const form = useForm({
    defaultValues: { seen: edition, edited: buildEditFormDefaults(edition) },
    validators: { onChange: editedEditionSchema },
    onSubmit: async ({ value, formApi }) => {
      setFailure(null);
      const read = await gpx.readOptional();
      gpx.reportError(read.errorKey);
      for (const xml of listWhen(read.errorKey === null, read.xml)) {
        await replaceEdition
          .mutateAsync(buildReplaceEditionPayload(edition.slug, value, xml))
          .then((answer) => {
            const reopened = reopenRecord(
              value,
              formApi.state.values.edited,
              answer,
              buildEditFormDefaults,
            );
            formApi.setFieldValue('seen', reopened.seen);
            formApi.setFieldValue('edited', reopened.edited);
            setStoredValues(describeStoredValues(i18n, STORED_EDITION_FIELDS, answer));
            if (answer.refusal !== null) throw answer.refusal;
            gpx.forgetFile(gpx.file);
          })
          .catch((error: unknown) => {
            setFailure(selectEditionWriteError(error));
          });
      }
    },
  });
  const values = useSelector(form.store, (state) => state.values.edited);

  function startRace(): void {
    const isConfirmed = globalThis.confirm(t('admin.setup.confirm-live'));
    setFailure(null);
    for (const slug of listWhen(isConfirmed, edition.slug)) {
      transition.mutate(
        { slug, status: 'live' },
        {
          onError: (error: unknown) => {
            setFailure(selectEditionWriteError(error));
          },
        },
      );
    }
  }

  function removeEdition(): void {
    const isConfirmed = globalThis.confirm(
      t('admin.setup.delete-confirm', { name: edition.displayName }),
    );
    setFailure(null);
    for (const slug of listWhen(isConfirmed, edition.slug)) {
      deleteEdition.mutate(
        { slug },
        {
          onError: (error: unknown) => {
            setFailure(selectEditionDeleteError(error));
          },
        },
      );
    }
  }

  const scheduleErrorKey = selectScheduleErrorKey(values.startsAt, values.endsAt);
  const shownFailure = selectShownFailure(failure, scheduleErrorKey);
  const isBusy = replaceEdition.isPending || deleteEdition.isPending || transition.isPending;

  return (
    <Card label={t('admin.setup.edit-title')}>
      <form
        className="flex flex-col gap-2 px-3 py-2 short:gap-1 short:px-2 short:py-1 sm:gap-3 sm:px-5 sm:py-3"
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
              form.setFieldValue('edited.slug', next);
            },
            onBlur: () => {
              void form.validateField('edited.slug', 'blur');
            },
          }}
          displayName={{
            value: values.displayName,
            onValueChange: (next) => {
              form.setFieldValue('edited.displayName', next);
            },
            onBlur: () => {
              void form.validateField('edited.displayName', 'blur');
            },
          }}
          startsAt={{
            value: values.startsAt,
            onValueChange: (next) => {
              form.setFieldValue('edited.endsAt', endFollowingStart.followStart(values, next));
              form.setFieldValue('edited.startsAt', next);
            },
            onBlur: () => {
              endFollowingStart.releaseStart();
              void form.validateField('edited.startsAt', 'blur');
            },
          }}
          endsAt={{
            value: values.endsAt,
            onValueChange: (next) => {
              endFollowingStart.releaseStart();
              form.setFieldValue('edited.endsAt', next);
            },
            onBlur: () => {
              void form.validateField('edited.endsAt', 'blur');
            },
          }}
          intervalMinutes={{
            value: values.intervalMinutes,
            onValueChange: (next) => {
              form.setFieldValue('edited.intervalMinutes', next);
            },
            onBlur: () => {
              void form.validateField('edited.intervalMinutes', 'blur');
            },
          }}
          scheduleErrorKey={scheduleErrorKey}
          scheduleErrorClassName="short:-mb-1.5"
          isSlugLocked
          gpxLabel={t('admin.setup.gpx-current', {
            distance: t('common.distance', {
              kilometres: formatLocaleKilometres(edition.gpx.distanceMeters, i18n.language),
            }),
            elevation: t('common.elevation-gain', {
              metres: formatElevationMetres(edition.gpx.elevationGainMeters),
            }),
          })}
          gpxFile={gpx.file}
          onGpxFileChange={gpx.pickFile}
          isGpxRequired={false}
          gpxErrorKey={gpx.errorKey}
        />
        <Show when={shownFailure !== null}>
          <ErrorText className="short:-my-1">
            {t(shownFailure?.key ?? 'common.error', {
              ...shownFailure?.parameters,
              values: storedValues,
            })}
          </ErrorText>
        </Show>
        <div className="grid grid-cols-3 gap-2 short:grid-cols-[auto_auto_auto] short:gap-1 sm:flex">
          <Button type="submit" variant="primary" size="small" disabled={isBusy}>
            {t(
              selectLabel(
                replaceEdition.isPending,
                'admin.setup.updating',
                'admin.setup.update-action',
              ),
            )}
          </Button>
          <Button variant="primary" size="small" onClick={startRace} disabled={isBusy}>
            {t(
              selectLabel(transition.isPending, 'admin.setup.starting', 'admin.setup.start-action'),
            )}
          </Button>
          <Button variant="danger" size="small" onClick={removeEdition} disabled={isBusy}>
            {t(selectLabel(deleteEdition.isPending, 'admin.setup.deleting', 'admin.setup.delete'))}
          </Button>
        </div>
      </form>
    </Card>
  );
}
