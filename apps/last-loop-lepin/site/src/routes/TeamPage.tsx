import { useTranslation } from 'react-i18next';
import { getCurrentTime } from '../clock-store';
import { formatEditionYear } from '../lib/formatters.utils';
import { MonoNote } from '../components/atoms/MonoNote';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { PageHeading } from '../components/atoms/PageHeading';
import {
  isTeamFullySigned,
  selectRegistrationPath,
} from '../components/organisms/registration-status.core';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { TeamRoster } from '../components/organisms/TeamRoster';
import { selectLabel } from '../lib/label.utils';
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
  const isTeamMissing = registration.isSuccess && team === null;
  const editionYear = formatEditionYear(
    currentEdition.data?.edition?.startsAt ?? null,
    new Date(getCurrentTime()),
  );

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      <Show when={signedIn.isSuccess && account === null}>
        <SignInPanel place="account" />
      </Show>
      {listPresent(team).map((myTeam) => (
        <div key={myTeam.code} className="flex flex-col gap-[18px]">
          <PageHeading
            eyebrow={t('team.eyebrow-year', { year: editionYear })}
            title={myTeam.name}
          />
          <TeamRoster
            team={myTeam}
            bibLabel={myRegistration?.bibLabel ?? null}
            origin={globalThis.location.origin}
          />
          <MonoNote tracking="wide">
            {t(
              selectLabel(
                isTeamFullySigned(myTeam.completeness),
                'team.complete',
                'team.incomplete',
              ),
            )}
          </MonoNote>
        </div>
      ))}
      <Show when={isTeamMissing}>
        <PageHeading eyebrow={t('team.eyebrow')} title={t('team.no-team')} />
        <ActionLink href={selectRegistrationPath(myRegistration)}>
          {t('team.see-my-registration')}
        </ActionLink>
      </Show>
    </div>
  );
}
