import type { JSX, RefCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { ToldRefusal } from '../../lib/band/told-refusals.core';
import { composeClassName } from '../atoms/class-name.utils';
import { selectSectionLabelKey } from './refused-change.core';

export interface RefusedChangePlaceProps {
  readonly change: ToldRefusal;
  readonly shortenedRef?: RefCallback<HTMLElement>;
}

const SHORTENED_CLASS = 'line-clamp-2 [display:-webkit-inline-box] align-bottom';

// @FollowsBlueprint molecule-presentational
export function RefusedChangePlace({ change, shortenedRef }: RefusedChangePlaceProps): JSX.Element {
  const { t } = useTranslation();
  const section = t(selectSectionLabelKey(change.root));
  const deletion = change.isDeletion ? t('common.delete') : null;
  const detail = change.deleted === null ? deletion : change.deleted.name;
  return (
    <span
      ref={shortenedRef}
      className={composeClassName(
        'font-medium text-ink wrap-anywhere',
        shortenedRef !== undefined && SHORTENED_CLASS,
      )}
    >
      {[section, detail].filter((part) => part !== null).join(' · ')}
    </span>
  );
}
