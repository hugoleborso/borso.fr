import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';

export interface FailureNoticeProps {
  readonly changeError?: unknown;
  readonly readError?: unknown;
  readonly className?: string;
}

// @FollowsBlueprint molecule-presentational
export function FailureNotice({
  changeError = null,
  readError = null,
  className,
}: FailureNoticeProps): JSX.Element | null {
  const { t } = useTranslation();
  if (changeError === null && readError === null) return null;
  return (
    <p className={composeClassName('m-0 text-meta text-danger', className)} role="alert">
      {t(changeError === null ? 'common.readFailed' : 'common.writeFailed')}
    </p>
  );
}
