import { useForm, useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { navigate } from '../../lib/navigation';
import { listPresent } from '../../lib/optional.utils';
import {
  useAcceptWaiver,
  useJoinTeam,
  useReplaceProfile,
} from '../../lib/queries/registration.queries';
import type { RunnerProfileDto } from '../../lib/race.types';
import { ErrorText } from '../atoms/ErrorText';
import { WaiverConsent } from '../molecules/WaiverConsent';
import { type RegistrationErrorKey, selectRegistrationErrorKey } from './registration-status.core';
import { FormGapsNote } from './FormGapsNote';
import { deriveTeamJoinFormGaps, hasNoGap } from './form-gaps.core';
import { RunnerProfileFields } from './RunnerProfileFields';
import { buildProfileFormDefaults, buildProfilePayload } from './shotgun-card.core';

const ID_PREFIX = 'team-join';
const TEAM_PATH = '/equipe';

interface TeamJoinFormProps {
  readonly teamCode: string;
  readonly editionSlug: string;
  readonly profile: RunnerProfileDto | null;
  readonly requiresLicenceOrPps: boolean;
  readonly waiverVersion: string;
}

// @FollowsBlueprint organism-form
export function TeamJoinForm({
  teamCode,
  editionSlug,
  profile,
  requiresLicenceOrPps,
  waiverVersion,
}: TeamJoinFormProps) {
  const { t } = useTranslation();
  const [failure, setFailure] = useState<RegistrationErrorKey | null>(null);
  const [hasAcceptedWaiver, setHasAcceptedWaiver] = useState(false);
  const replaceProfile = useReplaceProfile();
  const joinTeam = useJoinTeam();
  const acceptWaiver = useAcceptWaiver();
  const form = useForm({
    defaultValues: buildProfileFormDefaults(profile),
    onSubmit: async ({ value }) => {
      setFailure(null);
      await replaceProfile
        .mutateAsync(buildProfilePayload(value))
        .then(async () => joinTeam.mutateAsync(teamCode))
        .then(async () =>
          acceptWaiver.mutateAsync({ editionSlug, textVersion: waiverVersion }).catch(() => null),
        )
        .then(() => {
          navigate(TEAM_PATH);
        })
        .catch((error: unknown) => {
          setFailure(selectRegistrationErrorKey(error));
        });
    },
  });
  const values = useSelector(form.store, (state) => state.values);
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const gaps = deriveTeamJoinFormGaps(values, requiresLicenceOrPps, hasAcceptedWaiver);
  const isReady = hasNoGap(gaps);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <RunnerProfileFields
        idPrefix={ID_PREFIX}
        values={values}
        requiresLicenceOrPps={requiresLicenceOrPps}
        onFieldChange={(name, value) => {
          form.setFieldValue(name, value);
        }}
      />
      <WaiverConsent
        id={`${ID_PREFIX}-waiver`}
        isChecked={hasAcceptedWaiver}
        onCheckedChange={setHasAcceptedWaiver}
      />
      {listPresent(failure).map((key) => (
        <ErrorText key={key}>{t(key)}</ErrorText>
      ))}
      <FormGapsNote gaps={gaps} />
      <button
        type="submit"
        disabled={!isReady || isSubmitting}
        className="flex min-h-14 items-center justify-center border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50"
      >
        {t(selectLabel(isSubmitting, 'team.joining', 'team.join'))}
      </button>
    </form>
  );
}
