import { useForm, useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { useReplaceEditionSettings } from '../../lib/queries/edition-settings.queries';
import type { EditionSettingsDto } from '../../lib/race.types';
import { ErrorText } from '../atoms/ErrorText';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { DatePickerField } from '../molecules/DatePickerField';
import { FormField } from '../molecules/FormField';
import { OrganiserListEditor } from './OrganiserListEditor';
import {
  buildSettingsFormDefaults,
  buildSettingsPayload,
  listInvalidSettingsFields,
  SEAT_COUNTER_BOUNDS,
  type SeatCounterName,
  stepCounter,
} from './registration-settings-form.core';
import { StationListEditor } from './StationListEditor';

const COUNTERS = [
  { name: 'soloSeats', labelKey: 'admin.config.solo-seats' },
  { name: 'relaySeats', labelKey: 'admin.config.relay-seats' },
  { name: 'relayTeamSize', labelKey: 'admin.config.relay-team-size' },
] as const satisfies readonly { readonly name: SeatCounterName; readonly labelKey: string }[];

const STEP_DOWN = -1;
const STEP_UP = 1;

type SaveOutcome = 'idle' | 'saved' | 'failed';

interface RegistrationSettingsFormProps {
  readonly settings: EditionSettingsDto;
  readonly locale: string;
  readonly signedInEmail: string;
}

// @FollowsBlueprint organism-form
export function RegistrationSettingsForm({
  settings,
  locale,
  signedInEmail,
}: RegistrationSettingsFormProps) {
  const { t } = useTranslation();
  const [outcome, setOutcome] = useState<SaveOutcome>('idle');
  const replaceSettings = useReplaceEditionSettings(settings.editionSlug);

  const form = useForm({
    defaultValues: buildSettingsFormDefaults(settings),
    onSubmit: async ({ value }) => {
      setOutcome('idle');
      await replaceSettings
        .mutateAsync(buildSettingsPayload(value))
        .then(() => {
          setOutcome('saved');
        })
        .catch(() => {
          setOutcome('failed');
        });
    },
  });
  const values = useSelector(form.store, (state) => state.values);
  const invalidFields = new Set(listInvalidSettingsFields(values));

  return (
    <form
      className="mx-auto flex w-full max-w-[560px] flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <DatePickerField
        id="config-shotgun-opens-at"
        label={t('admin.config.shotgun-opens-at')}
        kind="date-time"
        value={values.shotgunOpensAt}
        onValueChange={(value) => {
          form.setFieldValue('shotgunOpensAt', value);
        }}
      />
      <Show when={invalidFields.has('shotgunOpensAt')}>
        <ErrorText>{t('admin.config.invalid-date')}</ErrorText>
      </Show>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {COUNTERS.map((counter) => (
          <div key={counter.name} className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-3">
              {t(counter.labelKey)}
            </span>
            <div className="flex items-stretch border-2 border-ink">
              <button
                type="button"
                className="min-h-12 min-w-12 font-display text-[24px] font-black"
                aria-label={t('admin.config.decrease', { label: t(counter.labelKey) })}
                onClick={() => {
                  form.setFieldValue(
                    counter.name,
                    stepCounter(values[counter.name], STEP_DOWN, SEAT_COUNTER_BOUNDS[counter.name]),
                  );
                }}
              >
                −
              </button>
              <span className="flex flex-1 items-center justify-center bg-bg-elev font-display text-[26px] font-black tabular-nums">
                {values[counter.name]}
              </span>
              <button
                type="button"
                className="min-h-12 min-w-12 font-display text-[24px] font-black"
                aria-label={t('admin.config.increase', { label: t(counter.labelKey) })}
                onClick={() => {
                  form.setFieldValue(
                    counter.name,
                    stepCounter(values[counter.name], STEP_UP, SEAT_COUNTER_BOUNDS[counter.name]),
                  );
                }}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
      <FormField
        id="config-price"
        label={t('admin.config.price')}
        value={values.price}
        onValueChange={(value) => {
          form.setFieldValue('price', value);
        }}
      />
      <Show when={invalidFields.has('price')}>
        <ErrorText>{t('admin.config.invalid-price')}</ErrorText>
      </Show>
      <FormField
        id="config-relay-price"
        label={t('admin.config.relay-price')}
        value={values.relayPrice}
        onValueChange={(value) => {
          form.setFieldValue('relayPrice', value);
        }}
      />
      <Show when={invalidFields.has('relayPrice')}>
        <ErrorText>{t('admin.config.invalid-price')}</ErrorText>
      </Show>
      <FormField
        id="config-iban"
        label={t('admin.config.iban')}
        autoComplete="off"
        value={values.payeeIban}
        onValueChange={(value) => {
          form.setFieldValue('payeeIban', value);
        }}
      />
      <Show when={invalidFields.has('payeeIban')}>
        <ErrorText>{t('admin.config.invalid-iban')}</ErrorText>
      </Show>
      <FormField
        id="config-wero"
        label={t('admin.config.wero')}
        autoComplete="off"
        value={values.weroHandle}
        onValueChange={(value) => {
          form.setFieldValue('weroHandle', value);
        }}
      />
      <StationListEditor
        stations={values.stations}
        locale={locale}
        onStationsChange={(stations) => {
          form.setFieldValue('stations', stations);
        }}
      />
      <OrganiserListEditor
        emails={values.organiserEmails}
        signedInEmail={signedInEmail}
        onEmailsChange={(emails) => {
          form.setFieldValue('organiserEmails', emails);
        }}
      />
      <label
        htmlFor="config-pps"
        className="flex min-h-12 items-center justify-between gap-3 border-2 border-ink bg-bg-elev px-3 font-mono text-[12px] font-semibold uppercase"
      >
        {t('admin.config.requires-licence')}
        <input
          id="config-pps"
          type="checkbox"
          role="switch"
          aria-checked={values.requiresLicenceOrPps}
          className="h-5 w-5 accent-[var(--color-forest)]"
          checked={values.requiresLicenceOrPps}
          onChange={(event) => {
            form.setFieldValue('requiresLicenceOrPps', event.target.checked);
          }}
        />
      </label>
      <FormField
        id="config-whatsapp"
        label={t('admin.config.whatsapp')}
        type="url"
        autoComplete="off"
        value={values.whatsappUrl}
        onValueChange={(value) => {
          form.setFieldValue('whatsappUrl', value);
        }}
      />
      <Show when={invalidFields.has('whatsappUrl')}>
        <ErrorText>{t('admin.config.invalid-whatsapp')}</ErrorText>
      </Show>
      <Show when={outcome === 'saved'}>
        <MonoNote>{t('admin.config.saved')}</MonoNote>
      </Show>
      <Show when={outcome === 'failed'}>
        <ErrorText>{t('admin.config.save-failed')}</ErrorText>
      </Show>
      <button
        type="submit"
        disabled={invalidFields.size > 0 || replaceSettings.isPending}
        className="flex min-h-14 items-center justify-center border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50"
      >
        {t(selectLabel(replaceSettings.isPending, 'admin.config.saving', 'admin.config.save'))}
      </button>
    </form>
  );
}
