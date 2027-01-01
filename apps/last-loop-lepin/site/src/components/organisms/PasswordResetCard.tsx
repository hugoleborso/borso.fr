import { useTranslation } from 'react-i18next';
import { Card, CardBody } from '../atoms/Card';
import { CardHeader } from '../atoms/CardHeader';
import { Show } from '../atoms/Show';
import { PasswordResetForm } from './PasswordResetForm';
import type { ReportFailure } from './send-about.utils';

interface PasswordResetCardProps {
  readonly place: 'page' | 'tab';
  readonly onFailureChange: ReportFailure;
}

// @FollowsBlueprint organism-presentational
export function PasswordResetCard({ place, onFailureChange }: PasswordResetCardProps) {
  const { t } = useTranslation();
  return (
    <Card label={t('admin.password-reset.title')}>
      <Show when={place === 'page'}>
        <CardHeader title={t('admin.password-reset.title')} />
      </Show>
      <CardBody>
        <PasswordResetForm
          idPrefix="password-reset"
          email=""
          asksEmail
          onFailureChange={onFailureChange}
        />
      </CardBody>
    </Card>
  );
}
