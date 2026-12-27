import { useTranslation } from 'react-i18next';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { ErrorText } from '../atoms/ErrorText';
import { type AdminErrorMessage, selectShownNames } from './admin-errors.core';

const TEXT_CLASS_BY_NAME_SIZE: Readonly<Record<NameSize, string>> = {
  regular:
    'short:-my-0.5 sideways:-my-1 short:font-display! short:text-[11px]! short:leading-none!',
  long: 'short:-my-0.5 font-display! text-[11px]! leading-none!',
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
      failure.parameters.name,
    ],
  );
  const nameSize = failure.changedParts === undefined ? selectNameSize(name) : 'long';
  return (
    <ErrorText className={TEXT_CLASS_BY_NAME_SIZE[nameSize]}>
      {t(failure.key, { ...failure.parameters, name })}
    </ErrorText>
  );
}
