import { MAXIMUM_TEAM_NAME_LENGTH } from '@domain/registration-limits.core';
import { useForm, useSelector } from '@tanstack/react-form';
import clsx from 'clsx';
import { Fragment, type ReactNode, useState } from 'react';
import { Icon } from '../atoms/Icon';
import { useTranslation } from 'react-i18next';
import { reopenRecord } from '../../lib/changed-fields.utils';
import { navigate } from '../../lib/navigation';
import { listPresent } from '../../lib/optional.utils';
import {
  useAcceptWaiver,
  useReplaceProfile,
  useRequestSeat,
} from '../../lib/queries/registration.queries';
import type { PublicRegistrationSettingsDto, RunnerProfileDto } from '../../lib/race.types';
import { describeStoredValues } from '../../lib/stored-values.utils';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { ShrinkingGap } from '../atoms/ShrinkingGap';
import { StubTicket } from '../atoms/StubTicket';
import { FormField } from '../molecules/FormField';
import {
  formatEuros,
  type RegistrationErrorKey,
  selectRegistrationErrorKey,
} from './registration-status.core';
import { FormGapsNote } from './FormGapsNote';
import {
  deriveShotgunFormGaps,
  hasNoGap,
  type RegistrationFormTab,
  selectOpeningTab,
  selectSubmitIconName,
} from './form-gaps.core';
import { RegistrationFormTabs } from './RegistrationFormTabs';
import { RunnerProfileFields } from './RunnerProfileFields';
import {
  areOfferedKindsFull,
  buildProfilePayload,
  buildProfileFormDefaults,
  buildShotgunRequestPayload,
  isKindFull,
  listOfferedKinds,
  selectKindLabelKey,
  selectKindTabState,
  selectPriceCents,
  selectSeatTally,
  selectSubmitLabelKey,
  type ShotgunChoice,
  STORED_PROFILE_FIELDS,
} from './shotgun-card.core';

const ID_PREFIX = 'shotgun';
const PAYMENT_PATH = '/paiement';

const KIND_TAB_CLASS =
  'flex min-h-12 short:min-h-11 flex-1 items-center justify-center gap-2 border-2 border-ink font-display text-[18px] font-black uppercase';

const KIND_TAB_CLASS_BY_STATE = {
  active: 'bg-ink text-paper',
  inactive: 'bg-bg-elev text-ink',
} as const;

const SUBMIT_CLASS =
  'flex min-h-12 short:min-h-11 items-center justify-between gap-2 border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50';

interface ShotgunFormProps {
  readonly editionSlug: string;
  readonly settings: PublicRegistrationSettingsDto;
  readonly profile: RunnerProfileDto | null;
  readonly waiverVersion: string;
  readonly isOpen: boolean;
  readonly isSignedIn: boolean;
  readonly card: ReactNode;
  readonly choice: ShotgunChoice;
  readonly onChoiceChange: (choice: ShotgunChoice) => void;
  readonly isLatestAction: boolean;
  readonly onAttempt: () => void;
}

// @FollowsBlueprint organism-form
export function ShotgunForm({
  editionSlug,
  settings,
  profile,
  waiverVersion,
  isOpen,
  isSignedIn,
  card,
  choice,
  onChoiceChange,
  isLatestAction,
  onAttempt,
}: ShotgunFormProps) {
  const { t, i18n } = useTranslation();
  const [failure, setFailure] = useState<RegistrationErrorKey | null>(null);
  const shownFailure = isLatestAction ? failure : null;
  const [selectedTab, setSelectedTab] = useState<RegistrationFormTab>(() =>
    selectOpeningTab(
      deriveShotgunFormGaps(
        { ...buildProfileFormDefaults(profile), ...choice },
        settings.requiresLicenceOrPps,
        isSignedIn,
      ),
    ),
  );
  const [hasAcceptedWaiver, setHasAcceptedWaiver] = useState(false);
  const [storedValues, setStoredValues] = useState('');
  const replaceProfile = useReplaceProfile();
  const requestSeat = useRequestSeat();
  const acceptWaiver = useAcceptWaiver();

  const form = useForm({
    defaultValues: { seen: profile, edited: buildProfileFormDefaults(profile) },
    onSubmit: async ({ value, formApi }) => {
      setFailure(null);
      onAttempt();
      if (!isSignedIn) {
        await requestSeat
          .mutateAsync(buildShotgunRequestPayload(editionSlug, choice))
          .catch((error: unknown) => {
            setFailure(selectRegistrationErrorKey(error));
          });
        return;
      }
      await replaceProfile
        .mutateAsync(buildProfilePayload(value))
        .then(async (answer) => {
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
          return await requestSeat.mutateAsync(buildShotgunRequestPayload(editionSlug, choice));
        })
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
  const values = useSelector(form.store, (state) => state.values.edited);
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const gaps = deriveShotgunFormGaps(
    { ...values, ...choice },
    settings.requiresLicenceOrPps,
    isSignedIn,
  );
  const hasWaiverItNeeds = !isSignedIn || hasAcceptedWaiver;
  const canSubmit = isOpen && hasNoGap(gaps) && hasWaiverItNeeds && !isSubmitting;
  const isChosenKindFull = isOpen && isKindFull(settings, choice.kind);

  const teamName = (
    <Show when={choice.kind === 'relay'}>
      <FormField
        maximumLength={MAXIMUM_TEAM_NAME_LENGTH}
        id={`${ID_PREFIX}-team-name`}
        label={t('shotgun.team-name')}
        required
        value={choice.teamName}
        onValueChange={(value) => {
          onChoiceChange({ ...choice, teamName: value });
        }}
      />
    </Show>
  );

  const ticket = (
    <>
      {card}
      <Show when={listOfferedKinds(settings).length > 1}>
        <ShrinkingGap />
        <div className="flex" role="group" aria-label={t('shotgun.kind-label')}>
          {listOfferedKinds(settings).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={choice.kind === kind}
              className={clsx(
                KIND_TAB_CLASS,
                KIND_TAB_CLASS_BY_STATE[selectKindTabState(choice.kind, kind)],
              )}
              onClick={() => {
                onChoiceChange({ ...choice, kind });
              }}
            >
              {t(selectKindLabelKey(kind))}
              {listPresent(selectPriceCents(settings, kind)).map((priceCents) => (
                <span key="price" className="font-mono text-[13px] font-semibold">
                  {formatEuros(priceCents, i18n.language)}
                </span>
              ))}
            </button>
          ))}
        </div>
      </Show>
      <Show when={choice.kind === 'relay'}>
        <ShrinkingGap />
        <p className="m-0 font-mono text-[12px] short:leading-tight text-ink-3">
          {t('shotgun.relay-team-size', { size: settings.relayTeamSize })}
        </p>
      </Show>
      <Show when={isChosenKindFull && !areOfferedKindsFull(settings)}>
        <ShrinkingGap />
        <StubTicket
          testId="shotgun-full"
          title={t('shotgun.full.title')}
          stub={t('shotgun.full.seats', {
            taken: selectSeatTally(settings, choice.kind).count,
            count: selectSeatTally(settings, choice.kind).count,
          })}
        />
      </Show>
      {listPresent(shownFailure).map((key) => (
        <Fragment key={key}>
          <ShrinkingGap />
          <ErrorText>{t(key, { values: storedValues })}</ErrorText>
        </Fragment>
      ))}
    </>
  );

  const submitLabel = (
    <>
      {t(selectSubmitLabelKey(isSubmitting, isChosenKindFull))}
      <Icon name={selectSubmitIconName(canSubmit, isChosenKindFull)} />
    </>
  );

  return (
    <form
      className="contents max-sm:*:aria-hidden:basis-1"
      data-refusal={shownFailure}
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit) void form.handleSubmit();
      }}
    >
      <Show when={isSignedIn}>
        <RegistrationFormTabs
          idPrefix={ID_PREFIX}
          mainLabel={t('shotgun.tabs.bib')}
          main={ticket}
          details={
            <>
              {teamName}
              <ShrinkingGap />
              <RunnerProfileFields
                idPrefix={ID_PREFIX}
                values={values}
                requiresLicenceOrPps={settings.requiresLicenceOrPps}
                onFieldChange={(name, value) => {
                  form.setFieldValue(`edited.${name}`, value);
                }}
              />
              <ShrinkingGap />
              <FormGapsNote gaps={gaps} />
            </>
          }
          submit={submitLabel}
          isSubmittable={canSubmit}
          hasAcceptedWaiver={hasAcceptedWaiver}
          onWaiverChange={setHasAcceptedWaiver}
          gaps={gaps}
          selected={selectedTab}
          onSelect={setSelectedTab}
        />
      </Show>
      <Show when={!isSignedIn}>
        {ticket}
        <Show when={choice.kind === 'relay'}>
          <ShrinkingGap />
        </Show>
        {teamName}
        <ShrinkingGap />
        <FormGapsNote gaps={gaps} />
        <ShrinkingGap />
        <button type="submit" disabled={!canSubmit} className={SUBMIT_CLASS}>
          {submitLabel}
        </button>
      </Show>
    </form>
  );
}
