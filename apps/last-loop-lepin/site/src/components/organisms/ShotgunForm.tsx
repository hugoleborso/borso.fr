import { useForm, useSelector } from '@tanstack/react-form';
import clsx from 'clsx';
import { useState } from 'react';
import { Icon } from '../atoms/Icon';
import { useTranslation } from 'react-i18next';
import { navigate } from '../../lib/navigation';
import { listPresent } from '../../lib/optional.utils';
import {
  useAcceptWaiver,
  useReplaceProfile,
  useRequestSeat,
} from '../../lib/queries/registration.queries';
import type { PublicRegistrationSettingsDto, RunnerProfileDto } from '../../lib/race.types';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { StubTicket } from '../atoms/StubTicket';
import { FormField } from '../molecules/FormField';
import { WaiverConsent } from '../molecules/WaiverConsent';
import { type RegistrationErrorKey, selectRegistrationErrorKey } from './registration-status.core';
import { FormGapsNote } from './FormGapsNote';
import { deriveShotgunFormGaps, hasNoGap, selectSubmitIconName } from './form-gaps.core';
import { RunnerProfileFields } from './RunnerProfileFields';
import {
  areOfferedKindsFull,
  buildProfilePayload,
  buildShotgunFormDefaults,
  buildShotgunRequestPayload,
  isKindFull,
  listOfferedKinds,
  selectKindLabelKey,
  selectKindTabState,
  selectSeatTally,
  selectSubmitLabelKey,
} from './shotgun-card.core';

const ID_PREFIX = 'shotgun';
const PAYMENT_PATH = '/paiement';

const KIND_TAB_CLASS =
  'flex-1 min-h-11 border-2 border-ink font-display text-[18px] font-black uppercase';

const KIND_TAB_CLASS_BY_STATE = {
  active: 'bg-ink text-paper',
  inactive: 'bg-bg-elev text-ink',
} as const;

interface ShotgunFormProps {
  readonly editionSlug: string;
  readonly settings: PublicRegistrationSettingsDto;
  readonly profile: RunnerProfileDto | null;
  readonly waiverVersion: string;
  readonly isOpen: boolean;
  readonly isSignedIn: boolean;
}

// @FollowsBlueprint organism-form
export function ShotgunForm({
  editionSlug,
  settings,
  profile,
  waiverVersion,
  isOpen,
  isSignedIn,
}: ShotgunFormProps) {
  const { t } = useTranslation();
  const [failure, setFailure] = useState<RegistrationErrorKey | null>(null);
  const replaceProfile = useReplaceProfile();
  const requestSeat = useRequestSeat();
  const acceptWaiver = useAcceptWaiver();

  const form = useForm({
    defaultValues: buildShotgunFormDefaults(profile),
    onSubmit: async ({ value }) => {
      setFailure(null);
      if (!isSignedIn) {
        await requestSeat
          .mutateAsync(buildShotgunRequestPayload(editionSlug, value))
          .catch((error: unknown) => {
            setFailure(selectRegistrationErrorKey(error));
          });
        return;
      }
      await replaceProfile
        .mutateAsync(buildProfilePayload(value))
        .then(async () => requestSeat.mutateAsync(buildShotgunRequestPayload(editionSlug, value)))
        .then(async () =>
          acceptWaiver.mutateAsync({ editionSlug, textVersion: waiverVersion }).catch(() => null),
        )
        .then(() => {
          navigate(PAYMENT_PATH);
        })
        .catch((error: unknown) => {
          setFailure(selectRegistrationErrorKey(error));
        });
    },
  });
  const values = useSelector(form.store, (state) => state.values);
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const gaps = deriveShotgunFormGaps(values, settings.requiresLicenceOrPps, isSignedIn);
  const isComplete = hasNoGap(gaps);
  const canSubmit = isOpen && isComplete && !isSubmitting;
  const isChosenKindFull = isOpen && isKindFull(settings, values.kind);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <Show when={listOfferedKinds(settings).length > 1}>
        <div className="flex" role="group" aria-label={t('shotgun.kind-label')}>
          {listOfferedKinds(settings).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={values.kind === kind}
              className={clsx(
                KIND_TAB_CLASS,
                KIND_TAB_CLASS_BY_STATE[selectKindTabState(values.kind, kind)],
              )}
              onClick={() => {
                form.setFieldValue('kind', kind);
              }}
            >
              {t(selectKindLabelKey(kind))}
            </button>
          ))}
        </div>
      </Show>
      <Show when={values.kind === 'relay'}>
        <FormField
          id={`${ID_PREFIX}-team-name`}
          label={t('shotgun.team-name')}
          required
          value={values.teamName}
          onValueChange={(value) => {
            form.setFieldValue('teamName', value);
          }}
        />
        <p className="m-0 font-mono text-[12px] text-ink-3">
          {t('shotgun.relay-team-size', { size: settings.relayTeamSize })}
        </p>
      </Show>
      <Show when={isSignedIn}>
        <RunnerProfileFields
          idPrefix={ID_PREFIX}
          values={values}
          requiresLicenceOrPps={settings.requiresLicenceOrPps}
          onFieldChange={(name, value) => {
            form.setFieldValue(name, value);
          }}
        />
        <WaiverConsent
          id={`${ID_PREFIX}-waiver`}
          isChecked={values.hasAcceptedWaiver}
          onCheckedChange={(isChecked) => {
            form.setFieldValue('hasAcceptedWaiver', isChecked);
          }}
        />
      </Show>
      {listPresent(failure).map((key) => (
        <ErrorText key={key}>{t(key)}</ErrorText>
      ))}
      <Show when={isChosenKindFull && !areOfferedKindsFull(settings)}>
        <StubTicket
          testId="shotgun-full"
          title={t('shotgun.full.title')}
          stub={t('shotgun.full.seats', {
            taken: selectSeatTally(settings, values.kind).count,
            count: selectSeatTally(settings, values.kind).count,
          })}
        />
      </Show>
      <FormGapsNote gaps={gaps} />
      <button
        type="submit"
        disabled={!canSubmit}
        className="flex min-h-14 items-center justify-between gap-2 border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50"
      >
        {t(selectSubmitLabelKey(isSubmitting, isChosenKindFull))}
        <Icon name={selectSubmitIconName(canSubmit, isChosenKindFull)} />
      </button>
    </form>
  );
}
