import { useTranslation } from 'react-i18next';
import { PageBody } from '../components/atoms/PageBody';
import { PageHeader } from '../components/molecules/PageHeader';

// @FollowsBlueprint route-one-screen-at-a-time
export function DeclarePage() {
  const { t } = useTranslation();
  return (
    <PageBody>
      <PageHeader title={t('screen.declare')} />
    </PageBody>
  );
}
