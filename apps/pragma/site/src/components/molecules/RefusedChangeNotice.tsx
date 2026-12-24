import { useTranslation } from 'react-i18next';
import { RefusedChangeActions, type RefusedChangeActionsProps } from './RefusedChangeActions';
import { RefusalReason } from './RefusalReason';
import { selectNumberLabelKey, selectSectionLabelKey } from './refused-change.core';

export interface RefusedChangeNoticeProps extends RefusedChangeActionsProps {
  readonly isToldAbove?: boolean;
}

// @FollowsBlueprint molecule-presentational
export function RefusedChangeNotice({
  isToldAbove = false,
  ...actions
}: RefusedChangeNoticeProps): JSX.Element {
  const { t } = useTranslation();
  const { change } = actions;
  const section = t(selectSectionLabelKey(change.root));
  const place = change.isDeletion ? [section, t('common.delete')] : [section];
  const named = isToldAbove ? [] : place;
  const numbers = change.typedNumbers.map(
    ({ name, values }) => `${t(selectNumberLabelKey(change.root, name))} ${values.join(', ')}`,
  );
  const [firstTyped, ...otherLines] = [...change.typedTexts, ...numbers];
  const firstLine = [...named, firstTyped].filter((part) => part !== undefined).join(' · ');
  return (
    <div className="flex items-start gap-2 pr-1 pl-4">
      <div className="min-w-0 flex-1 py-2">
        {isToldAbove ? null : (
          <p className="m-0">
            {t(change.canSendAgain ? 'common.changeNotSaved' : 'common.changeRefused')}
            <RefusalReason answer={change.refusedWith} />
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
