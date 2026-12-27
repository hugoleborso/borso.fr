import { useTranslation } from 'react-i18next';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { ErrorText } from '../atoms/ErrorText';
import type { AdminErrorMessage } from './admin-errors.core';

const TEXT_CLASS_BY_NAME_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'short:-my-0.5 sideways:-my-1',
  long: 'font-display! text-[11px]! leading-none!',
};

interface AdminFailureProps {
  readonly failure: AdminErrorMessage | null;
}

// @FollowsBlueprint organism-presentational
export function AdminFailure({ failure }: AdminFailureProps) {
  const { t } = useTranslation();
  if (failure === null) return null;
  const name =
    failure.changedParts
      ?.map((part) => ('name' in part ? part.name : t(part.labelKey)))
      .join(', ') ?? failure.parameters.name;
  const nameSize = failure.changedParts === undefined ? selectNameSize(name) : 'long';
  return (
    <ErrorText className={TEXT_CLASS_BY_NAME_SIZE[nameSize]}>
      {t(failure.key, { ...failure.parameters, name })}
    </ErrorText>
  );
}
