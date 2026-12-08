import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { composeClassName } from '../atoms/class-name.utils';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';
import { useDeleteCommitment } from '../../lib/queries/commitments.queries';
import { selectPageLabel } from '../../lib/wikilinks.core';
import { CommitmentWithSources } from './CommitmentWithSources';

export interface CommitmentDetailProps {
  readonly path: string;
}

// @FollowsBlueprint organism-mutation-panel
export function CommitmentDetail({ path }: CommitmentDetailProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const deleteCommitment = useDeleteCommitment();
  const [isConfirming, setIsConfirming] = useState(false);
  const press = usePressGesture({
    onLongPress: () => {
      openActionSheet({ title: selectPageLabel(path), subject: { kind: 'commitment', path } });
    },
  });
  return (
    <article className="pt-2 flex flex-col gap-4 pb-6">
      <div
        {...press.handlers}
        className={composeClassName('flex items-center gap-1 -ml-3', PRESSABLE_CLASS_NAME)}
      >
        <Button
          variant="quiet"
          size="icon"
          aria-label={t('brain.page.back')}
          onClick={() => void navigate(-1)}
        >
          <Icon name="back" size={22} />
        </Button>
        <p className="m-0 min-w-0 flex-1 text-xs font-mono text-ink-faint truncate">{path}</p>
      </div>
      <CommitmentWithSources path={path} />
      {isConfirming ? (
        <div className="flex flex-wrap items-center gap-2 px-1">
          <p className="m-0 min-w-0 basis-full text-caption text-ink-muted">
            {t('commitments.delete.question')}
          </p>
          <Button
            variant="danger"
            onClick={() => {
              deleteCommitment.mutate({ path });
              void navigate(-1);
            }}
          >
            {t('commitments.delete.confirm')}
          </Button>
          <Button variant="quiet" onClick={() => setIsConfirming(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      ) : (
        <div className="flex gap-2 px-1">
          <Button variant="quiet" className="text-danger" onClick={() => setIsConfirming(true)}>
            <Icon name="remove" size={18} />
            {t('commitments.delete.ask')}
          </Button>
        </div>
      )}
    </article>
  );
}
