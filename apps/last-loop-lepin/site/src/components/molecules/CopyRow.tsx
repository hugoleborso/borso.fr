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
    <div className="flex shrink-0 items-center justify-between gap-2 border-2 border-ink bg-bg-elev py-0.5 short:py-0 pl-3">
      <div className="flex min-w-0 flex-col">
        <span className="font-mono text-[11px] short:leading-none font-semibold uppercase tracking-[0.12em] text-ink-3">
          {label}
        </span>
        <span className="min-w-0 font-mono text-[14px] font-semibold leading-tight short:leading-none tabular-nums [overflow-wrap:anywhere]">
          {value}
        </span>
      </div>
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
  );
}
