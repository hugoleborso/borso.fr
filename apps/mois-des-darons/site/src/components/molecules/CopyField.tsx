import { clsx } from 'clsx';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { didCopyTextToClipboard } from '../../lib/clipboard.adapter';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

const CLASS_BY_LOOK = {
  address: 'text-[0.9375rem] font-semibold lg:text-base',
  password: 'text-2xl font-bold tracking-wider',
} as const;

const COPY_STROKE = 2;
const DONE_STROKE = 3;

type CopyOutcome = 'waiting' | 'copied' | 'refused';

interface CopyFieldProps {
  readonly label: string;
  readonly text: string;
  readonly look: keyof typeof CLASS_BY_LOOK;
}

// @FollowsBlueprint molecule-local-state
export function CopyField({ label, text, look }: CopyFieldProps) {
  const { t } = useTranslation();
  const labelId = useId();
  const [outcome, setOutcome] = useState<CopyOutcome>('waiting');
  const isCopied = outcome === 'copied';
  const isRefused = outcome === 'refused';

  const copy = async () => {
    setOutcome((await didCopyTextToClipboard(text)) ? 'copied' : 'refused');
  };

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-1.5">
      <span id={labelId} className="text-sm font-bold lg:text-[0.9375rem]">
        {label}
      </span>
      <span className="flex min-h-14 items-stretch border-b-3 border-ink bg-sunk">
        <span
          className={clsx(
            'min-w-0 flex-1 self-center px-3.5 py-2 leading-tight wrap-anywhere select-all',
            CLASS_BY_LOOK[look],
          )}
        >
          {text}
        </span>
        <span className="flex items-center bg-ink">
          <Button
            variant="strong"
            size="icon"
            aria-label={isCopied ? t('copy.done') : t('copy.action')}
            title={t('copy.action')}
            onClick={() => void copy()}
          >
            <Icon
              name={isCopied ? 'done' : 'copy'}
              strokeWidth={isCopied ? DONE_STROKE : COPY_STROKE}
            />
          </Button>
        </span>
      </span>
      <span aria-live="polite" className="text-sm font-semibold text-brick empty:hidden">
        {isRefused ? t('copy.failed') : null}
      </span>
    </div>
  );
}
