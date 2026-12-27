import { watchShown } from '../../lib/page-visibility.adapter';
import { useTranslation } from 'react-i18next';
import { RefusedChangeActions, type RefusedChangeActionsProps } from './RefusedChangeActions';
import { RefusalReason } from './RefusalReason';
import { RefusedChangePlace } from './RefusedChangePlace';
import { selectNumberLabelKey, selectRefusalSentenceKey } from './refused-change.core';

export interface RefusedChangeNoticeProps extends RefusedChangeActionsProps {
  readonly isSentenceAbove?: boolean;
  readonly onShown: (key: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function RefusedChangeNotice({
  isSentenceAbove = false,
  onShown,
  ...actions
}: RefusedChangeNoticeProps): JSX.Element {
  const { t } = useTranslation();
  const { change } = actions;
  const isOnDeleted = change.deleted !== null;
  const isDeletionTold = isOnDeleted && !isSentenceAbove;
  const numbers = change.typedNumbers.map(
    ({ name, values }) => `${t(selectNumberLabelKey(change.root, name))} ${values.join(', ')}`,
  );
  const typed = [...change.typedTexts, ...numbers];
  return (
    <div
      ref={isDeletionTold ? watchShown(() => onShown(change.key)) : undefined}
      className="flex items-start gap-2 pr-1 pl-4"
    >
      <div className="min-w-0 flex-1 py-3">
        <p className="m-0">
          {isDeletionTold ? `${t(selectRefusalSentenceKey(change, true))} ` : null}
          <RefusedChangePlace change={change} />
          {isSentenceAbove || isOnDeleted ? null : <RefusalReason answer={change.refusedWith} />}
        </p>
        {typed.length === 0 ? null : (
          <p className="m-0 font-medium text-ink whitespace-pre-line wrap-anywhere">
            {typed.join('\n')}
          </p>
        )}
      </div>
      <RefusedChangeActions {...actions} />
    </div>
  );
}
