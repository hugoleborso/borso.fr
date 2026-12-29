import { useTranslation } from 'react-i18next';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { ErrorText } from '../atoms/ErrorText';
import { selectShownNames } from './admin-errors.core';

const TEXT_CLASS_BY_NAME_SIZE: Readonly<Record<NameSize, string>> = {
  regular: '',
  long: 'font-display! text-[11px]! leading-tight!',
};

interface FollowFailureProps {
  readonly names: readonly string[];
}

// @FollowsBlueprint organism-presentational
export function FollowFailure({ names }: FollowFailureProps) {
  const { t } = useTranslation();
  const name = selectShownNames(names);
  return (
    <ErrorText className={TEXT_CLASS_BY_NAME_SIZE[selectNameSize(name)]}>
      {t('follow.failed', { name })}
    </ErrorText>
  );
}
