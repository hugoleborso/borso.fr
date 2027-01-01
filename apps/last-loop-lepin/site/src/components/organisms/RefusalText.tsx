import { useTranslation } from 'react-i18next';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { ErrorText } from '../atoms/ErrorText';
import type { AdminErrorMessage } from './admin-errors.core';
import { selectShownNames } from './send-refusal.core';

const TEXT_CLASS_BY_NAME_SIZE: Readonly<Record<NameSize, string>> = {
  regular:
    'short:-mt-0.75 short:-mb-px short:font-display! short:text-[11px]! short:leading-tight!',
  long: 'short:-mt-0.75 short:-mb-px font-display! text-[11px]! leading-tight!',
};

interface RefusalTextProps {
  readonly failure: AdminErrorMessage | null;
  readonly isNamedAround?: boolean;
}

// @FollowsBlueprint organism-presentational
export function RefusalText({ failure, isNamedAround = false }: RefusalTextProps) {
  const { t } = useTranslation();
  if (failure === null) return null;
  const about = isNamedAround ? undefined : failure.about;
  const name = selectShownNames(
    failure.changedParts?.map((part) => ('name' in part ? part.name : t(part.labelKey))) ??
      about ??
      [],
  );
  const isCompact = isNamedAround || failure.changedParts !== undefined;
  const nameSize = isCompact ? 'long' : selectNameSize(name);
  const reason = t(failure.key, { ...failure.parameters, name });
  return (
    <ErrorText className={TEXT_CLASS_BY_NAME_SIZE[nameSize]}>
      {about === undefined ? reason : t('admin.failure-about', { name, reason })}
    </ErrorText>
  );
}
