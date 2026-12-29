import { useTranslation } from 'react-i18next';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { ErrorText } from '../atoms/ErrorText';
import { type AdminErrorMessage, selectShownNames } from './admin-errors.core';

const TEXT_CLASS_BY_NAME_SIZE: Readonly<Record<NameSize, string>> = {
  regular:
    'short:-mt-0.75 short:-mb-px short:font-display! short:text-[11px]! short:leading-tight!',
  long: 'short:-mt-0.75 short:-mb-px font-display! text-[11px]! leading-tight!',
};

interface AdminFailureProps {
  readonly failure: AdminErrorMessage | null;
}

// @FollowsBlueprint organism-presentational
export function AdminFailure({ failure }: AdminFailureProps) {
  const { t } = useTranslation();
  if (failure === null) return null;
  const name = selectShownNames(
    failure.changedParts?.map((part) => ('name' in part ? part.name : t(part.labelKey))) ?? [
      failure.about ?? failure.parameters.name,
    ],
  );
  const nameSize = failure.changedParts === undefined ? selectNameSize(name) : 'long';
  const reason = t(failure.key, { ...failure.parameters, name });
  return (
    <ErrorText className={TEXT_CLASS_BY_NAME_SIZE[nameSize]}>
      {failure.about === undefined ? reason : t('admin.failure-about', { name, reason })}
    </ErrorText>
  );
}
