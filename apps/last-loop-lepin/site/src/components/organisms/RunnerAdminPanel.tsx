import {
  MAXIMUM_BIB,
  MAXIMUM_RUNNER_NAME_LENGTH,
  MINIMUM_BIB,
  PHOTO_CONTENT_TYPES,
} from '@domain/runner-limits.core';
import { buildRunnerSlug } from '@domain/runner-slug.core';
import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBibLabel } from '../../lib/formatters.utils';
import { useCreateRunner, useRunnerRoster } from '../../lib/queries/runners';
import type { RaceEditionDto } from '../../lib/race.types';
import { WhenRead } from '../molecules/WhenRead';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { FileInput } from '../atoms/FileInput';
import { Label } from '../atoms/Label';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { AdminRunnerRow } from '../molecules/AdminRunnerRow';
import { FormField } from '../molecules/FormField';
import { type AdminErrorMessage, selectRunnerCreateError } from './admin-errors.core';
import {
  describeRunnerPanel,
  MINIMUM_NAME_LENGTH,
  readBibNumber,
  RUNNER_FORM_DEFAULTS,
  runnerFormValuesSchema,
  type RunnerPanelBody,
  type RunnerPanelTab,
} from './runner-form.core';
import { useRunnerPhotoUpload } from './useRunnerPhotoUpload';

const FIRST_OF_ITS_NAME = 1;
const NAME_FIELD_ID = 'runner-name';
const BIB_FIELD_ID = 'runner-bib';
const PHOTO_FIELD_ID = 'runner-photo';
const ACCEPTED_PHOTO_TYPES = PHOTO_CONTENT_TYPES.join(',');
const NAME_FIELD_STYLE = { flex: 1, minWidth: 180 } as const;
const BIB_FIELD_STYLE = { width: 80 } as const;

interface RunnerAdminPanelProps {
  readonly edition: RaceEditionDto;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
}

// @FollowsBlueprint organism-form
export function RunnerAdminPanel({ edition, onFailureChange }: RunnerAdminPanelProps) {
  const { t } = useTranslation();
  const roster = useRunnerRoster(edition.slug);
  const createRunner = useCreateRunner();
  const photoUpload = useRunnerPhotoUpload(edition.slug);
  const [tab, setTab] = useState<RunnerPanelTab>('list');
  const [photoFieldKey, setPhotoFieldKey] = useState(0);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  function emptyPhotoField(): void {
    setPhotoFile(null);
    setPhotoFieldKey((key) => key + 1);
  }

  const form = useForm({
    defaultValues: RUNNER_FORM_DEFAULTS,
    validators: { onChange: runnerFormValuesSchema },
    onSubmit: async ({ value, formApi }) => {
      onFailureChange(null);
      try {
        const photoKey = await photoUpload.uploadPhoto(
          buildRunnerSlug(value.displayName, FIRST_OF_ITS_NAME),
          photoFile,
        );
        await createRunner.mutateAsync({
          editionSlug: edition.slug,
          displayName: value.displayName.trim(),
          bib: readBibNumber(value.bib),
          photoKey,
        });
        emptyPhotoField();
        formApi.reset();
      } catch (error: unknown) {
        onFailureChange(selectRunnerCreateError(error));
      }
    },
  });

  const isSending = useSelector(form.store, (state) => state.isSubmitting);
  const runners = roster.data?.runners ?? [];
  const panel = describeRunnerPanel({
    tab,
    runnerCount: roster.data?.runners.length ?? null,
    isSending,
  });
  const bodyByState: Readonly<Record<RunnerPanelBody, ReactNode>> = {
    add: (
      <Card>
        <form
          className="flex shrink-0 flex-col gap-3 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <form.Field name="displayName">
              {(field) => (
                <FormField
                  maximumLength={MAXIMUM_RUNNER_NAME_LENGTH}
                  id={NAME_FIELD_ID}
                  label={t('admin.runners.name')}
                  value={field.state.value}
                  onValueChange={field.handleChange}
                  onBlur={field.handleBlur}
                  required
                  minimumLength={MINIMUM_NAME_LENGTH}
                  style={NAME_FIELD_STYLE}
                />
              )}
            </form.Field>
            <form.Field name="bib">
              {(field) => (
                <FormField
                  id={BIB_FIELD_ID}
                  label={t('admin.runners.bib')}
                  type="number"
                  value={field.state.value}
                  onValueChange={field.handleChange}
                  onBlur={field.handleBlur}
                  required
                  minimum={MINIMUM_BIB}
                  maximum={MAXIMUM_BIB}
                  style={BIB_FIELD_STYLE}
                />
              )}
            </form.Field>
            <div className="flex flex-col gap-1.5" style={NAME_FIELD_STYLE}>
              <Label htmlFor={PHOTO_FIELD_ID}>{t('admin.runners.photo')}</Label>
              <FileInput
                key={photoFieldKey}
                id={PHOTO_FIELD_ID}
                accept={ACCEPTED_PHOTO_TYPES}
                capture="user"
                chooseLabel={t('common.choose-file')}
                chosenFile={photoFile?.name ?? null}
                onFileChange={setPhotoFile}
              />
            </div>
            <div className="flex flex-col gap-1.5 self-end">
              <Button type="submit" variant="primary" size="small" disabled={panel.isSending}>
                {t(panel.submitKey)}
              </Button>
            </div>
          </div>
        </form>
      </Card>
    ),
    unread: <WhenRead isRead={false}>{null}</WhenRead>,
    empty: <p className="m-0 text-ink-3">{t('admin.runners.empty')}</p>,
    list: (
      <ul
        // eslint-disable-next-line borso/no-vertical-scroll-container -- The runners are the one list of this screen.
        className="m-0 min-h-0 list-none overflow-y-auto border-2 border-ink bg-bg-elev p-0"
      >
        {runners.map((runner) => (
          <AdminRunnerRow
            key={runner.slug}
            mark={formatBibLabel(runner.bib)}
            displayName={runner.displayName}
            detail={runner.slug}
          />
        ))}
      </ul>
    ),
  };

  return (
    <>
      <SegmentedChoice
        label={t('admin.tab.runners')}
        options={[
          {
            value: 'list',
            label: t('admin.runners.segment-list', {
              total: roster.data === undefined ? t('common.empty-value') : runners.length,
            }),
          },
          { value: 'add', label: t('admin.runners.add') },
        ]}
        selected={tab}
        onSelect={(next) => {
          setTab(next);
          emptyPhotoField();
        }}
      />
      {bodyByState[panel.body]}
    </>
  );
}
