import type { CalendarDay } from '@domain/paris-calendar.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { getPortraitAddress, getProofAddress } from '../../lib/api.client';
import { formatHour, formatShortWeekday } from '../../lib/day-label.utils';
import type { Success } from '../../lib/queries/successes.queries';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { Portrait } from '../atoms/Portrait';
import { LongText } from './LongText';
import { selectCardHeight } from './success-row.core';
import { FittedName } from '../atoms/FittedName';

const ROW_CLASS_BY_HEIGHT = [
  null,
  'lg:row-span-1',
  'lg:row-span-2',
  'lg:row-span-3',
  'lg:row-span-4',
  'lg:row-span-5',
  'lg:row-span-6',
] as const;

interface SuccessRowProps {
  readonly success: Success;
  readonly day: CalendarDay;
  readonly isLead: boolean;
  readonly onOpen: (successId: string) => void;
  readonly onRefuse?: ((successId: string) => void) | undefined;
  readonly onDeclareAgain?: ((taskId: string) => void) | undefined;
}

// @FollowsBlueprint molecule-presentational
export function SuccessRow({
  success,
  day,
  isLead,
  onOpen,
  onRefuse,
  onDeclareAgain,
}: SuccessRowProps) {
  const { t } = useTranslation();
  const { id, task, declaredBy, declaredAt, points, proof, isRefused, refusalReason } = success;
  const { memberId, pseudo, photoVersion } = declaredBy;
  const canDeclareAgain = onDeclareAgain !== undefined;
  const height = selectCardHeight(success, { isLead, canDeclareAgain });
  const isPrivate = success.isProofAdminsOnly;
  const isProofHidden = proof === 'admins-only';
  const isProofShown = proof === 'visible';
  return (
    <li
      className={clsx(
        'flex flex-col border-b border-line bg-paper lg:border-b-0',
        ROW_CLASS_BY_HEIGHT[height],
        isLead ? 'lg:col-span-2 lg:row-start-1 xl:col-start-2' : null,
      )}
    >
      <div className="flex min-h-18 shrink-0 items-center gap-3 pl-5 lg:min-h-22 lg:pl-4">
        <Portrait
          pseudo={pseudo}
          photoAddress={getPortraitAddress({ id: memberId, photoVersion })}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1 py-3">
          <span className="flex flex-wrap items-baseline gap-x-2 leading-tight lg:flex-nowrap">
            <FittedName className="max-w-full text-[1.0625rem] font-bold">{pseudo}</FittedName>
            <time
              dateTime={declaredAt}
              className="shrink-0 text-[0.8125rem] font-medium text-ink-mute"
            >
              <span className="hidden lg:inline">{formatShortWeekday(day)}</span>
              <span className="lg:hidden">{formatHour(declaredAt)}</span>
            </time>
          </span>
          <span className="text-[0.9375rem] leading-tight font-medium wrap-break-word lg:line-clamp-2">
            {task.title}
          </span>
        </div>
        {onRefuse === undefined ? null : (
          <span className="-mr-3">
            <Button
              variant="bare"
              size="icon"
              aria-label={t('feed.refuse-one', { pseudo })}
              title={t('feed.refuse')}
              onClick={() => {
                onRefuse(id);
              }}
            >
              <Icon name="refuse" className="size-5" />
            </Button>
          </span>
        )}
        <span
          className={clsx(
            'flex min-w-19 items-center justify-center self-stretch px-3 font-display text-3xl lg:min-w-16',
            isRefused ? 'text-ink-mute line-through' : 'bg-butter lg:bg-butter-deep',
          )}
        >
          {points}
        </span>
      </div>
      {isRefused ? (
        <div
          className={clsx(
            'flex shrink-0 flex-col items-start gap-3 bg-sunk px-5 py-3.5 lg:px-4',
            isProofShown ? null : 'lg:flex-auto',
          )}
        >
          <div className="w-full text-[0.9375rem] leading-snug">
            <p className="font-bold text-brick">{t('feed.refused')}</p>
            {refusalReason === undefined ? null : (
              <LongText title={t('feed.reason')} text={refusalReason} fit="two-lines" />
            )}
          </div>
          {onDeclareAgain === undefined ? null : (
            <Button
              variant="strong"
              onClick={() => {
                onDeclareAgain(task.id);
              }}
            >
              <Icon name="retry" className="size-5" />
              {t('feed.declare-again')}
            </Button>
          )}
        </div>
      ) : null}
      {isProofHidden ? (
        <div
          role="img"
          aria-label={t('feed.private')}
          title={t('feed.private')}
          className="flex h-14 items-center justify-center lg:h-auto lg:flex-auto bg-ink text-butter"
        >
          <Icon name="private" />
        </div>
      ) : null}
      {isProofShown ? (
        <button
          type="button"
          aria-label={t('feed.open-photo', { pseudo })}
          onClick={() => {
            onOpen(id);
          }}
          className="group relative block aspect-4/3 max-lg:max-h-[calc(100svh-var(--install-height)-var(--bar-height)-1rem)] w-full overflow-hidden bg-sunk lg:aspect-auto lg:min-h-0 lg:flex-auto focus-visible:-outline-offset-3"
        >
          <img
            src={getProofAddress(id)}
            alt=""
            loading="lazy"
            className={clsx(
              'absolute inset-0 size-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-102',
              isRefused ? 'opacity-60' : null,
            )}
          />
          {isPrivate ? (
            <span className="absolute top-0 left-0 grid size-11 place-items-center bg-ink text-butter">
              <Icon name="private" className="size-5" />
              <span className="sr-only">{t('feed.private')}</span>
            </span>
          ) : null}
        </button>
      ) : null}
    </li>
  );
}
