import { useTranslation } from 'react-i18next';
import { ErrorText } from '../atoms/ErrorText';
import type { AdminErrorMessage } from './admin-errors.core';

interface AdminFailureProps {
  readonly failure: AdminErrorMessage | null;
  readonly className?: string;
}

// @FollowsBlueprint organism-presentational
export function AdminFailure({ failure, className }: AdminFailureProps) {
  const { t } = useTranslation();
  if (failure === null) return null;
  return <ErrorText className={className}>{t(failure.key, failure.parameters)}</ErrorText>;
}
