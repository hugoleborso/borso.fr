import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { reopenRecord } from '../../lib/changed-fields.utils';
import { selectLabel } from '../../lib/label.utils';
import { navigate } from '../../lib/navigation';
import { listPresent } from '../../lib/optional.utils';
import { useReplaceProfile } from '../../lib/queries/registration.queries';
import type { RunnerProfileDto } from '../../lib/race.types';
import { describeStoredValues } from '../../lib/stored-values.utils';
import { ErrorText } from '../atoms/ErrorText';
import { ShrinkingGap } from '../atoms/ShrinkingGap';
import { type RegistrationErrorKey, selectRegistrationErrorKey } from './registration-status.core';
import { FormGapsNote } from './FormGapsNote';
import { describeProfileForm } from './form-gaps.core';
import { RunnerProfileFields } from './RunnerProfileFields';
import {
  buildProfileFormDefaults,
  buildProfilePayload,
  STORED_PROFILE_FIELDS,
} from './shotgun-card.core';

const ID_PREFIX = 'runner-profile';

interface RunnerProfileFormProps {
  readonly profile: RunnerProfileDto | null;
  readonly requiresLicenceOrPps: boolean;
  readonly nextPath: string;
  readonly isLatestAction: boolean;
  readonly onAttempt: () => void;
}

// @FollowsBlueprint organism-form
export function RunnerProfileForm({
  profile,
  requiresLicenceOrPps,
  nextPath,
  isLatestAction,
  onAttempt,
}: RunnerProfileFormProps) {
  const { t, i18n } = useTranslation();
  const [failure, setFailure] = useState<RegistrationErrorKey | null>(null);
  const shownFailure = isLatestAction ? failure : null;
  const [storedValues, setStoredValues] = useState('');
  const replaceProfile = useReplaceProfile();
  const form = useForm({
    defaultValues: { seen: profile, edited: buildProfileFormDefaults(profile) },
    onSubmit: async ({ value, formApi }) => {
      setFailure(null);
      onAttempt();
      await replaceProfile
        .mutateAsync(buildProfilePayload(value))
        .then((answer) => {
          const reopened = reopenRecord(
            value,
            formApi.state.values.edited,
            answer,
            buildProfileFormDefaults,
          );
          formApi.setFieldValue('seen', reopened.seen);
          formApi.setFieldValue('edited', reopened.edited);
          setStoredValues(describeStoredValues(i18n, STORED_PROFILE_FIELDS, answer));
          if (answer.refusal !== null) throw answer.refusal;
          navigate(nextPath);
        })
        .catch((error: unknown) => {
          setFailure(selectRegistrationErrorKey(error));
        });
    },
  });
  const values = useSelector(form.store, (state) => state.values.edited);
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const { gaps, canSubmit } = describeProfileForm({
    values,
    requiresLicenceOrPps,
    isWaiverMissing: false,
    isSubmitting,
  });

  return (
    <form
      className="contents"
      data-testid="runner-profile-form"
      data-refusal={shownFailure}
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <h2 className="m-0 font-display type-28 short:type-22 font-black uppercase leading-tight">
        {t('shotgun.profile.title')}
      </h2>
      <ShrinkingGap />
      <RunnerProfileFields
        idPrefix={ID_PREFIX}
        values={values}
        requiresLicenceOrPps={requiresLicenceOrPps}
        onFieldChange={(name, value) => {
          form.setFieldValue(`edited.${name}`, value);
        }}
      />
      {listPresent(shownFailure).map((key) => (
        <Fragment key={key}>
          <ShrinkingGap />
          <ErrorText>{t(key, { values: storedValues })}</ErrorText>
        </Fragment>
      ))}
      <ShrinkingGap />
      <FormGapsNote gaps={gaps} />
      <ShrinkingGap />
      <button
        type="submit"
        // eslint-disable-next-line borso/submit-names-what-it-refuses -- FormGapsNote, just above, names each field to fill in or correct
        disabled={!canSubmit}
        className="flex min-h-12 items-center justify-center border-2 border-ink bg-rust px-4 font-display type-22 font-black uppercase text-on-rust disabled:opacity-50"
      >
        {t(selectLabel(isSubmitting, 'shotgun.profile.saving', 'shotgun.profile.save'))}
      </button>
    </form>
  );
}
