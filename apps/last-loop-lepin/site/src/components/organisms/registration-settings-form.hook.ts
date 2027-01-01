import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { type Dispatch, type SetStateAction, useState } from 'react';
import { listPresent } from '../../lib/optional.utils';
import { useReplaceEditionSettings } from '../../lib/queries/edition-settings.queries';
import type { EditionSettingsDto } from '../../lib/race.types';
import {
  type AdminErrorMessage,
  forgetSettingsSaveFailure,
  selectSettingsSaveError,
} from './admin-errors.core';
import {
  buildSettingsFormDefaults,
  buildSettingsPayload,
  readRefusedSettings,
  type SettingsEditValues,
  takeSavedSettings,
} from './registration-settings-form.core';

// @FollowsBlueprint hook-stateful-helper
export function useRegistrationSettingsForm(
  settings: EditionSettingsDto,
  onFailureChange: Dispatch<SetStateAction<AdminErrorMessage | null>>,
) {
  const [isSaved, setIsSaved] = useState(false);
  const replaceSettings = useReplaceEditionSettings(settings.editionSlug);

  const form = useForm({
    defaultValues: buildSettingsFormDefaults(settings),
    onSubmit: async ({ value, formApi }) => {
      setIsSaved(false);
      onFailureChange(null);
      await replaceSettings
        .mutateAsync(buildSettingsPayload(value))
        .then((answer) => {
          const typed = formApi.state.values;
          holdValues(takeSavedSettings(typed, value, answer.settings), typed !== value);
          setIsSaved(true);
        })
        .catch((error: unknown) => {
          onFailureChange(selectSettingsSaveError(error));
          for (const saved of listPresent(readRefusedSettings(error))) {
            const typed = formApi.state.values;
            holdValues(takeSavedSettings(typed, typed.seen, saved), true);
          }
        });
    },
  });
  const values = useSelector(form.store, (state) => state.values);
  const isSaving = useSelector(form.store, (state) => state.isSubmitting);

  function holdValues(held: SettingsEditValues, isEdited: boolean): void {
    if (!isEdited) {
      form.reset(held);
      return;
    }
    form.reset({ ...held, seen: form.state.values.seen });
    form.setFieldValue('seen', held.seen);
  }

  const setField: typeof form.setFieldValue = (...edit) => {
    onFailureChange(forgetSettingsSaveFailure);
    form.setFieldValue(...edit);
  };

  return {
    form,
    values,
    setField,
    isSaved,
    isSaving,
    isRefused: replaceSettings.error !== null,
  };
}
