import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { buttonVariants } from '../atoms/button.variants';
import { Card } from '../atoms/Card';
import { Icon, type IconName } from '../atoms/Icon';

export interface ReadyDraftCardProps {
  readonly href: string;
  readonly channelIcon: IconName;
  readonly labelLine: string;
  readonly subject?: string;
  readonly preview: string;
  readonly onDelete: () => void;
}

// @FollowsBlueprint molecule-local-state
export function ReadyDraftCard({
  href,
  channelIcon,
  labelLine,
  subject,
  preview,
  onDelete,
}: ReadyDraftCardProps): JSX.Element {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  return (
    <li>
      <Card className="short:px-3 short:py-2.5">
        <p className="flex items-center gap-1.5 m-0 text-caption font-semibold text-patina">
          <Icon name={channelIcon} size={14} />
          <span className="min-w-0 truncate">{labelLine}</span>
        </p>
        {subject === undefined ? null : (
          <p className="m-0 mt-1 text-body-sm font-semibold text-ink truncate">{subject}</p>
        )}
        <p className="m-0 mt-1 text-body-sm text-ink-muted line-clamp-2">{preview}</p>
        {isConfirming ? (
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <p className="m-0 min-w-0 flex-1 basis-40 text-caption text-ink-muted">
              {t('drafts.delete.question')}
            </p>
            <Button variant="danger" onClick={onDelete}>
              {t('drafts.delete.confirm')}
            </Button>
            <Button variant="quiet" onClick={() => setIsConfirming(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        ) : (
          <div className="flex gap-2 mt-3 short:mt-2">
            <Link
              to={href}
              className={buttonVariants({ variant: 'primary', className: 'flex-1 no-underline' })}
            >
              {t('drafts.card.open')}
            </Link>
            <Button className="flex-1" onClick={() => setIsConfirming(true)}>
              {t('drafts.delete.ask')}
            </Button>
          </div>
        )}
      </Card>
    </li>
  );
}
