import { useTranslation } from 'react-i18next';
import { Card, CardBody } from '../atoms/Card';
import { CardHeader } from '../atoms/CardHeader';
import { PasswordResetForm } from './PasswordResetForm';

// @FollowsBlueprint organism-presentational
export function PasswordResetCard() {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader title={t('admin.password-reset.title')} />
      <CardBody>
        <PasswordResetForm idPrefix="password-reset" email="" asksEmail />
      </CardBody>
    </Card>
  );
}
