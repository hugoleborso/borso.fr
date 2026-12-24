import { useTranslation } from 'react-i18next';
import type { RefusedChange } from '../../lib/outbox.core';
import { Button } from '../atoms/Button';
import { IconButton } from '../atoms/IconButton';
import { RefusalReason } from './RefusalReason';
import { selectNumberLabelKey, selectSectionLabelKey } from './refused-change.core';

export interface RefusedChangeNoticeProps {
  readonly change: RefusedChange;
  readonly isToldAbove?: boolean;
  readonly onSendAgain: (key: string) => void;
  readonly onDismiss: (key: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function RefusedChangeNotice(props: RefusedChangeNoticeProps): JSX.Element {
  const { t } = useTranslation();
  const { change, isToldAbove = false } = props;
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
      {change.canSendAgain ? (
        <Button
          variant="quiet"
          size="sm"
          icon="arrowR"
          onClick={() => props.onSendAgain(change.key)}
        >
          {t('common.sendAgain')}
        </Button>
      ) : null}
      <IconButton
        icon="close"
        label={t('common.dropChange')}
        onClick={() => props.onDismiss(change.key)}
      />
    </div>
  );
}
