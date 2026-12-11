import { useState } from 'react';
import { Icon } from '../atoms/Icon';
import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';

interface CopyRowProps {
  readonly label: string;
  readonly value: string;
}

// @FollowsBlueprint molecule-presentational
export function CopyRow({ label, value }: CopyRowProps) {
  const { t } = useTranslation();
  const [hasCopied, setHasCopied] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
        {label}
      </span>
      <div className="flex min-h-12 items-center justify-between gap-2 border-2 border-ink bg-bg-elev pl-3">
        <span className="min-w-0 font-mono text-[15px] font-semibold tabular-nums [overflow-wrap:anywhere]">
          {value}
        </span>
        <button
          type="button"
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 px-2.5 font-mono text-[11px] uppercase text-ink"
          aria-label={t('copy-row.copy', { label })}
          onClick={() => {
            void globalThis.navigator.clipboard.writeText(value).then(() => {
              setHasCopied(true);
            });
          }}
        >
          <Icon name="copy" size={18} />
          <span aria-live="polite">
            {t(selectLabel(hasCopied, 'copy-row.copied', 'copy-row.copy-short'))}
          </span>
        </button>
      </div>
    </div>
  );
}
