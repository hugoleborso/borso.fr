import { useForm, useSelector } from '@tanstack/react-form';
import { type ReactNode, useState } from 'react';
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
import { ShrinkingGap } from '../atoms/ShrinkingGap';
import { type RegistrationErrorKey, selectRegistrationErrorKey } from './registration-status.core';
import { FormGapsNote } from './FormGapsNote';
import {
  deriveProfileFormGaps,
  hasNoGap,
  type RegistrationFormTab,
  selectOpeningTab,
} from './form-gaps.core';
import { RegistrationFormTabs } from './RegistrationFormTabs';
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
  readonly roster: ReactNode;
}

// @FollowsBlueprint organism-form
export function TeamJoinForm({
  teamCode,
  editionSlug,
  profile,
  requiresLicenceOrPps,
  waiverVersion,
  roster,
}: TeamJoinFormProps) {
  const { t } = useTranslation();
  const [failure, setFailure] = useState<RegistrationErrorKey | null>(null);
  const [hasAcceptedWaiver, setHasAcceptedWaiver] = useState(false);
  const [selectedTab, setSelectedTab] = useState<RegistrationFormTab>(() =>
    selectOpeningTab(
      deriveProfileFormGaps(buildProfileFormDefaults(profile), requiresLicenceOrPps),
    ),
  );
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
  const gaps = deriveProfileFormGaps(values, requiresLicenceOrPps);
  const canSubmit = hasNoGap(gaps) && hasAcceptedWaiver && !isSubmitting;

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit) void form.handleSubmit();
      }}
    >
      <RegistrationFormTabs
        idPrefix={ID_PREFIX}
        mainLabel={t('team.tab')}
        main={
          <>
            {roster}
            {listPresent(failure).map((key) => (
              <ErrorText key={key}>{t(key)}</ErrorText>
            ))}
          </>
        }
        details={
          <>
            <RunnerProfileFields
              idPrefix={ID_PREFIX}
              values={values}
              requiresLicenceOrPps={requiresLicenceOrPps}
              onFieldChange={(name, value) => {
                form.setFieldValue(name, value);
              }}
            />
            <ShrinkingGap />
            <FormGapsNote gaps={gaps} />
          </>
        }
        submit={t(selectLabel(isSubmitting, 'team.joining', 'team.join'))}
        isSubmittable={canSubmit}
        hasAcceptedWaiver={hasAcceptedWaiver}
        onWaiverChange={setHasAcceptedWaiver}
        gaps={gaps}
        selected={selectedTab}
        onSelect={setSelectedTab}
      />
    </form>
  );
}
