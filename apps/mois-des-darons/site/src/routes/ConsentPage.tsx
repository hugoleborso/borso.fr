import { useTranslation } from 'react-i18next';
import { PageBody } from '../components/atoms/PageBody';
import { PageHeader } from '../components/molecules/PageHeader';
import type { SignedInMember } from '../lib/queries/account.queries';

interface ConsentPageProps {
  readonly member: SignedInMember;
  readonly query: string;
}

// @FollowsBlueprint route-detail-page
export function ConsentPage({ member, query }: ConsentPageProps) {
  const { t } = useTranslation();
  return (
    <main data-consent-query={query} className="flex min-h-svh flex-col pt-safe">
      <PageBody>
        <PageHeader title={t('screen.consent')} />
        <p className="px-5 font-bold">{member.pseudo}</p>
      </PageBody>
    </main>
  );
}
