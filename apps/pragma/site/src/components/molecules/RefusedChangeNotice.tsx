import { watchShown } from '../../lib/page-visibility.adapter';
import { useTranslation } from 'react-i18next';
import { RefusedChangeActions, type RefusedChangeActionsProps } from './RefusedChangeActions';
import { RefusalReason } from './RefusalReason';
import { RefusedChangePlace } from './RefusedChangePlace';
import {
  selectNumberLabelKey,
  selectRefusalSentenceKey,
  selectSectionLabelKey,
} from './refused-change.core';

export interface RefusedChangeNoticeProps extends RefusedChangeActionsProps {
  readonly isToldAbove?: boolean;
  readonly onShown: (key: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function RefusedChangeNotice({
  isToldAbove = false,
  onShown,
  ...actions
}: RefusedChangeNoticeProps): JSX.Element {
  const { t } = useTranslation();
  const { change } = actions;
  const section = t(selectSectionLabelKey(change.root));
  const isOnDeleted = change.deleted !== null;
  const place = change.isDeletion ? [section, t('common.delete')] : [section];
  const named = isToldAbove || isOnDeleted ? [] : place;
  const numbers = change.typedNumbers.map(
    ({ name, values }) => `${t(selectNumberLabelKey(change.root, name))} ${values.join(', ')}`,
  );
  const [firstTyped, ...otherLines] = [...change.typedTexts, ...numbers];
  const firstLine = [...named, firstTyped].filter((part) => part !== undefined).join(' · ');
  return (
    <div
      ref={isToldAbove || !isOnDeleted ? undefined : watchShown(() => onShown(change.key))}
      className="flex items-start gap-2 pr-1 pl-4"
    >
      <div className="min-w-0 flex-1 py-3">
        {isToldAbove ? null : (
          <p className="m-0">
            {t(selectRefusalSentenceKey(change, true))}{' '}
            {isOnDeleted ? (
              <RefusedChangePlace change={change} />
            ) : (
              <RefusalReason answer={change.refusedWith} />
            )}
          </p>
        )}
        <p className="m-0 font-medium text-ink whitespace-pre-line wrap-anywhere">
          {[firstLine, ...otherLines].join('\n')}
        </p>
      </div>
      <RefusedChangeActions {...actions} />
    </div>
  );
}
