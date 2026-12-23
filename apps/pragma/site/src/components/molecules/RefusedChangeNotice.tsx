import { useTranslation } from 'react-i18next';
import type { RefusedChange } from '../../lib/outbox.core';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';
import { selectSectionLabelKey } from './refused-change.core';

export interface RefusedChangeNoticeProps {
  readonly change: RefusedChange;
  readonly onSendAgain: () => void;
  readonly onDismiss: () => void;
}

// @FollowsBlueprint molecule-presentational
export function RefusedChangeNotice(props: RefusedChangeNoticeProps): JSX.Element {
  const { t } = useTranslation();
  const { change } = props;
  const section = t(selectSectionLabelKey(change.root));
  return (
    <div
      role="alert"
      className="flex items-center gap-2 border-b border-rule bg-leaf py-1 pr-1 pl-4 text-meta text-ink"
    >
      <Icon name="warn" size="sm" className="text-danger" />
      <span className="min-w-0 flex-1">
        <span className="block">
          {t(change.canSendAgain ? 'common.changeNotSaved' : 'common.changeRefused')}
        </span>
        <span className="block font-medium wrap-anywhere">
          {change.title === null ? section : `${section} · ${change.title}`}
        </span>
      </span>
      {change.canSendAgain ? (
        <Button variant="quiet" size="sm" icon="arrowR" onClick={props.onSendAgain}>
          {t('common.sendAgain')}
        </Button>
      ) : null}
      <IconButton icon="close" label={t('common.dropChange')} onClick={props.onDismiss} />
    </div>
  );
}
