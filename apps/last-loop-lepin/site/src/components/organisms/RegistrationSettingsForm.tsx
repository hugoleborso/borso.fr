import { useForm, useSelector } from '@tanstack/react-form';
import { type Dispatch, type SetStateAction, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { useReplaceEditionSettings } from '../../lib/queries/edition-settings.queries';
import type { EditionSettingsDto } from '../../lib/race.types';
import { ErrorText } from '../atoms/ErrorText';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { ShrinkingGap } from '../atoms/ShrinkingGap';
import { TabPanel } from '../atoms/TabPanel';
import { DatePickerField } from '../molecules/DatePickerField';
import { FormField } from '../molecules/FormField';
import { TabStrip } from '../molecules/TabStrip';
import {
  type AdminErrorMessage,
  forgetSettingsSaveFailure,
  SETTINGS_SAVE_FAILURE,
} from './admin-errors.core';
import { OrganiserListEditor } from './OrganiserListEditor';
import {
  buildSettingsFormDefaults,
  buildSettingsPayload,
  hasInvalidField,
  hasInvalidPrice,
  listInvalidSettingsFields,
  SEAT_COUNTER_BOUNDS,
  type SeatCounterName,
  SETTINGS_TABS,
  type SettingsTab,
  stepCounter,
} from './registration-settings-form.core';
import { StationListEditor } from './StationListEditor';

const COUNTERS = [
  { name: 'soloSeats', labelKey: 'admin.config.solo-seats' },
  { name: 'relaySeats', labelKey: 'admin.config.relay-seats' },
  { name: 'relayTeamSize', labelKey: 'admin.config.relay-team-size' },
] as const satisfies readonly { readonly name: SeatCounterName; readonly labelKey: string }[];

const ID_PREFIX = 'config';

const TAB_LABEL_KEY = {
  shotgun: 'shotgun.title',
  payment: 'payment.eyebrow',
  stations: 'admin.config.stations',
  organisers: 'admin.config.organisers-tab',
} as const satisfies Readonly<Record<SettingsTab, string>>;

const STEP_DOWN = -1;
const STEP_UP = 1;

interface RegistrationSettingsFormProps {
  readonly settings: EditionSettingsDto;
  readonly locale: string;
  readonly signedInEmail: string;
  readonly onFailureChange: Dispatch<SetStateAction<AdminErrorMessage | null>>;
}

// @FollowsBlueprint organism-form
export function RegistrationSettingsForm({
  settings,
  locale,
  signedInEmail,
  onFailureChange,
}: RegistrationSettingsFormProps) {
  const { t } = useTranslation();
  const [selectedTab, setSelectedTab] = useState<SettingsTab>('shotgun');
  const [isSaved, setIsSaved] = useState(false);
  const replaceSettings = useReplaceEditionSettings(settings.editionSlug);

  const form = useForm({
    defaultValues: buildSettingsFormDefaults(settings),
    onSubmit: async ({ value }) => {
      setIsSaved(false);
      onFailureChange(null);
      await replaceSettings
        .mutateAsync(buildSettingsPayload(value))
        .then(() => {
          setIsSaved(true);
        })
        .catch(() => {
          onFailureChange(SETTINGS_SAVE_FAILURE);
        });
    },
  });
  const values = useSelector(form.store, (state) => state.values);
  const invalidFields = new Set(listInvalidSettingsFields(values));
  const setField: typeof form.setFieldValue = (...edit) => {
    onFailureChange(forgetSettingsSaveFailure);
    form.setFieldValue(...edit);
  };
  const isPriceInvalid = hasInvalidPrice(invalidFields);

  return (
    <form
      className="mx-auto flex min-h-0 w-full max-w-[560px] flex-1 flex-col gap-3"
      data-tight={invalidFields.size > 0}
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <TabStrip
        idPrefix={ID_PREFIX}
        label={t('admin.tab.config')}
        options={SETTINGS_TABS.map((value) => ({
          value,
          label: t(TAB_LABEL_KEY[value]),
          isIncomplete: hasInvalidField(value, invalidFields),
        }))}
        selected={selectedTab}
        onSelect={setSelectedTab}
      />
      <ShrinkingGap />
      <TabPanel idPrefix={ID_PREFIX} value={selectedTab}>
        <Show when={selectedTab === 'shotgun'}>
          <div className="contents" data-labels="beside">
            <DatePickerField
              id="config-shotgun-opens-at"
              label={t('admin.config.shotgun-opens-at')}
              kind="date-time"
              value={values.shotgunOpensAt}
              onValueChange={(value) => {
                setField('shotgunOpensAt', value);
              }}
            />
          </div>
          <Show when={invalidFields.has('shotgunOpensAt')}>
            <ShrinkingGap />
            <ErrorText className="short:-my-1">{t('admin.config.invalid-date')}</ErrorText>
          </Show>
          <ShrinkingGap />
          <div className="grid grid-cols-2 items-end gap-3 short:gap-1 sideways:grid-cols-4">
            {COUNTERS.map((counter) => (
              <div key={counter.name} className="flex flex-col gap-1.5 short:gap-0.5">
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-3 short:leading-tight">
                  {t(counter.labelKey)}
                </span>
                <div className="flex items-stretch border-2 border-ink">
                  <button
                    type="button"
                    className="min-h-12 min-w-12 short:min-h-11 font-display text-[24px] font-black"
                    aria-label={t('admin.config.decrease', { label: t(counter.labelKey) })}
                    onClick={() => {
                      setField(
                        counter.name,
                        stepCounter(
                          values[counter.name],
                          STEP_DOWN,
                          SEAT_COUNTER_BOUNDS[counter.name],
                        ),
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
                    className="min-h-12 min-w-12 short:min-h-11 font-display text-[24px] font-black"
                    aria-label={t('admin.config.increase', { label: t(counter.labelKey) })}
                    onClick={() => {
                      setField(
                        counter.name,
                        stepCounter(
                          values[counter.name],
                          STEP_UP,
                          SEAT_COUNTER_BOUNDS[counter.name],
                        ),
                      );
                    }}
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
            <label htmlFor="config-pps" className="flex flex-col gap-1.5 short:gap-0.5">
              <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-3 short:leading-tight">
                {t('admin.config.requires-licence')}
              </span>
              <span className="flex min-h-13 short:min-h-12 items-center justify-center border-2 border-ink bg-bg-elev">
                <input
                  id="config-pps"
                  type="checkbox"
                  role="switch"
                  aria-checked={values.requiresLicenceOrPps}
                  className="h-6 w-6 accent-[var(--color-forest)]"
                  checked={values.requiresLicenceOrPps}
                  onChange={(event) => {
                    setField('requiresLicenceOrPps', event.target.checked);
                  }}
                />
              </span>
            </label>
          </div>
        </Show>
        <Show when={selectedTab === 'payment'}>
          <div
            data-labels="beside-sideways"
            className="grid grid-cols-2 items-end gap-3 short:gap-1"
          >
            <FormField
              id="config-price"
              label={t('admin.config.price')}
              value={values.price}
              onValueChange={(value) => {
                setField('price', value);
              }}
            />
            <FormField
              id="config-relay-price"
              label={t('admin.config.relay-price')}
              value={values.relayPrice}
              onValueChange={(value) => {
                setField('relayPrice', value);
              }}
            />
          </div>
          <Show when={isPriceInvalid}>
            <ShrinkingGap />
            <ErrorText className="short:-my-1">{t('admin.config.invalid-price')}</ErrorText>
          </Show>
          <ShrinkingGap />
          <div className="contents" data-labels="beside">
            <FormField
              id="config-iban"
              label={t('admin.config.iban')}
              autoComplete="off"
              value={values.payeeIban}
              onValueChange={(value) => {
                setField('payeeIban', value);
              }}
            />
          </div>
          <Show when={invalidFields.has('payeeIban')}>
            <ShrinkingGap />
            <ErrorText className="short:-my-1">{t('admin.config.invalid-iban')}</ErrorText>
          </Show>
          <ShrinkingGap />
          <div
            data-labels="beside-sideways"
            className="grid grid-cols-2 items-end gap-3 short:gap-1"
          >
            <FormField
              id="config-wero"
              label={t('admin.config.wero')}
              autoComplete="off"
              value={values.weroHandle}
              onValueChange={(value) => {
                setField('weroHandle', value);
              }}
            />
            <FormField
              id="config-whatsapp"
              label={t('admin.config.whatsapp')}
              type="url"
              autoComplete="off"
              value={values.whatsappUrl}
              onValueChange={(value) => {
                setField('whatsappUrl', value);
              }}
            />
          </div>
          <Show when={invalidFields.has('whatsappUrl')}>
            <ShrinkingGap />
            <ErrorText className="short:-my-1">{t('admin.config.invalid-whatsapp')}</ErrorText>
          </Show>
        </Show>
        <Show when={selectedTab === 'stations'}>
          <StationListEditor
            stations={values.stations}
            locale={locale}
            onStationsChange={(stations) => {
              setField('stations', stations);
            }}
          />
        </Show>
        <Show when={selectedTab === 'organisers'}>
          <OrganiserListEditor
            emails={values.organiserEmails}
            signedInEmail={signedInEmail}
            onEmailsChange={(emails) => {
              setField('organiserEmails', emails);
            }}
          />
        </Show>
      </TabPanel>
      <Show when={isSaved}>
        <ShrinkingGap />
        <MonoNote>{t('admin.config.saved')}</MonoNote>
      </Show>
      <ShrinkingGap />
      <button
        type="submit"
        disabled={invalidFields.size > 0 || replaceSettings.isPending}
        className="flex min-h-12 short:min-h-11 shrink-0 items-center justify-center border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50"
      >
        {t(selectLabel(replaceSettings.isPending, 'admin.config.saving', 'admin.config.save'))}
      </button>
    </form>
  );
}
