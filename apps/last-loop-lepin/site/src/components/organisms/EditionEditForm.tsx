import { useForm, useSelector } from '@tanstack/react-form';
import { useTranslation } from 'react-i18next';
import { formatElevationMetres, formatLocaleKilometres } from '../../lib/formatters.utils';
import { selectLabel } from '../../lib/label.utils';
import { listPresent, listWhen } from '../../lib/optional.utils';
import {
  useDeleteEdition,
  useIsEditionBeingWritten,
  useReplaceEdition,
  useTransitionEditionStatus,
} from '../../lib/queries/editions';
import type { RaceEditionDto } from '../../lib/race.types';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import {
  type AdminErrorMessage,
  selectEditionDeleteError,
  selectEditionSaveError,
  selectEditionWriteError,
} from './admin-errors.core';
import {
  buildEditFormDefaults,
  buildReplaceEditionPayload,
  type EditionEditValues,
  editionEditValuesSchema,
  readRefusedEdition,
  selectScheduleErrorKey,
  takeSavedEdition,
} from './edition-form.core';
import { EditionFormFields } from './EditionFormFields';
import { useEndFollowingStart } from './end-following-start.hook';
import { useGpxFile } from './useGpxFile';

const ID_PREFIX = 'setup';

interface EditionEditFormProps {
  readonly edition: RaceEditionDto;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
}

// @FollowsBlueprint organism-form
export function EditionEditForm({ edition, onFailureChange }: EditionEditFormProps) {
  const { t, i18n } = useTranslation();
  const gpx = useGpxFile();
  const replaceEdition = useReplaceEdition();
  const deleteEdition = useDeleteEdition((error) => {
    onFailureChange(selectEditionDeleteError(error));
  });
  const transition = useTransitionEditionStatus((error) => {
    onFailureChange(selectEditionWriteError(error));
  });
  const endFollowingStart = useEndFollowingStart();

  const form = useForm({
    defaultValues: buildEditFormDefaults(edition),
    validators: { onChange: editionEditValuesSchema },
    onSubmit: async ({ value, formApi }) => {
      onFailureChange(null);
      const read = await gpx.readOptional();
      gpx.reportError(read.errorKey);
      for (const xml of listWhen(read.errorKey === null, read.xml)) {
        await replaceEdition
          .mutateAsync(buildReplaceEditionPayload(edition.slug, value, xml))
          .then((answer) => {
            const typed = formApi.state.values;
            gpx.forgetFile(gpx.file);
            holdValues(takeSavedEdition(typed, value, answer.edition), typed !== value);
          })
          .catch((error: unknown) => {
            for (const saved of listPresent(readRefusedEdition(error))) {
              const typed = formApi.state.values;
              holdValues(takeSavedEdition(typed, typed.seen, saved), true);
            }
            const { startsAt, endsAt } = formApi.state.values;
            onFailureChange(
              selectEditionSaveError(error, selectScheduleErrorKey(startsAt, endsAt)),
            );
          });
      }
    },
  });
  const values = useSelector(form.store, (state) => state.values);

  function keepSeenWhileEdited(seen: EditionEditValues['seen']): void {
    form.setFieldValue('seen', seen);
  }

  function holdValues(held: EditionEditValues, isEdited: boolean): void {
    endFollowingStart.releaseStart();
    form.reset(held, { keepDefaultValues: true });
    for (const seen of listWhen(isEdited, held.seen)) keepSeenWhileEdited(seen);
  }

  function startRace(): void {
    const isConfirmed = globalThis.confirm(t('admin.setup.confirm-live'));
    onFailureChange(null);
    for (const slug of listWhen(isConfirmed, edition.slug)) {
      transition.mutate({ slug, status: 'live' });
    }
  }

  function removeEdition(): void {
    const isConfirmed = globalThis.confirm(
      t('admin.setup.delete-confirm', { name: edition.displayName }),
    );
    onFailureChange(null);
    for (const slug of listWhen(isConfirmed, edition.slug)) {
      deleteEdition.mutate({ slug });
    }
  }

  const isBeingWritten = useIsEditionBeingWritten();
  const isBusy = replaceEdition.isPending || isBeingWritten;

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
          isSlugLocked
          gpxLabel={t('admin.setup.gpx-current', {
            distance: t('common.distance', {
              kilometres: formatLocaleKilometres(values.distanceMeters, i18n.language),
            }),
            elevation: t('common.elevation-gain', {
              metres: formatElevationMetres(values.elevationGainMeters),
            }),
          })}
          gpxFile={gpx.file}
          onGpxFileChange={(file) => {
            gpx.pickFile(file);
            keepSeenWhileEdited(values.seen);
          }}
          isGpxRequired={false}
          gpxErrorKey={gpx.errorKey}
        />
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
