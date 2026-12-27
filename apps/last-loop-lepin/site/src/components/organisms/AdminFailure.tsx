import { useTranslation } from 'react-i18next';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { ErrorText } from '../atoms/ErrorText';
import type { AdminErrorMessage } from './admin-errors.core';

const TEXT_CLASS_BY_NAME_SIZE: Readonly<Record<NameSize, string>> = {
  regular: '',
  long: 'font-display! text-[11px]! leading-none!',
};

interface AdminFailureProps {
  readonly failure: AdminErrorMessage | null;
}

// @FollowsBlueprint organism-presentational
export function AdminFailure({ failure }: AdminFailureProps) {
  const { t } = useTranslation();
  if (failure === null) return null;
  const nameSize = selectNameSize(failure.parameters.name);
  return (
    <ErrorText className={TEXT_CLASS_BY_NAME_SIZE[nameSize]}>
      {t(failure.key, failure.parameters)}
    </ErrorText>
  );
}
