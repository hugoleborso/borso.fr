import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime } from '../clock-store';
import { formatEditionYear } from '../lib/formatters.utils';
import { Screen } from '../components/atoms/Screen';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { PageHeading } from '../components/atoms/PageHeading';
import { selectRegistrationPath } from '../components/organisms/registration-status.core';
import { MissingPlaceNote } from '../components/organisms/MissingPlaceNote';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { TeamRoster } from '../components/organisms/TeamRoster';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useMyRegistration } from '../lib/queries/registration.queries';

// @FollowsBlueprint route-list-page
export function TeamPage() {
  const { t } = useTranslation();
  const currentEdition = useCurrentEdition();
  const editionSlug = currentEdition.data?.edition?.slug ?? '';
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const registration = useMyRegistration(editionSlug, account !== null);
  const myRegistration = registration.data?.registration ?? null;
  const team = myRegistration?.team ?? null;
  const isTeamMissing = registration.data !== undefined && team === null;
  const editionYear = formatEditionYear(
    currentEdition.data?.edition?.startsAt ?? null,
    new Date(getCurrentTime()),
  );

  return (
    <Screen>
      <Show when={signedIn.data?.account === null}>
        <SignInPanel place="account" />
      </Show>
      <MissingPlaceNote />
      {listPresent(team).map((myTeam) => (
        <Fragment key={myTeam.code}>
          <PageHeading
            size="compact"
            eyebrow={t('team.eyebrow-year', { year: editionYear })}
            title={myTeam.name}
          />
          <TeamRoster
            team={myTeam}
            bibLabel={myRegistration?.bibLabel ?? null}
            origin={globalThis.location.origin}
          />
        </Fragment>
      ))}
      <Show when={isTeamMissing}>
        <PageHeading eyebrow={t('team.eyebrow')} title={t('team.no-team')} />
        <ActionLink href={selectRegistrationPath(myRegistration)}>
          {t('team.see-my-registration')}
        </ActionLink>
      </Show>
    </Screen>
  );
}
