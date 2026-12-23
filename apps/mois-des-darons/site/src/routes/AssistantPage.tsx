import { useTranslation } from 'react-i18next';
import { PageBody } from '../components/atoms/PageBody';
import { PageHeader } from '../components/molecules/PageHeader';

// @FollowsBlueprint route-list-page
export function AssistantPage() {
  const { t } = useTranslation();
  return (
    <PageBody>
      <PageHeader title={t('screen.assistant')} />
    </PageBody>
  );
}
