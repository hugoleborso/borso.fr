import clsx from 'clsx';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';

interface ReceiptRowProps {
  readonly label: string;
  readonly value: string;
}

const VALUE_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'text-[15px]',
  long: 'text-[12px] leading-tight',
};

const ROW_CLASS =
  'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line py-2 short:py-1 last:border-b-0';

// @FollowsBlueprint atom-plain
export function ReceiptRow({ label, value }: ReceiptRowProps) {
  return (
    <div className={ROW_CLASS}>
      <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-3">{label}</dt>
      <dd
        className={clsx(
          'm-0 text-right font-semibold [overflow-wrap:anywhere]',
          VALUE_CLASS_BY_SIZE[selectNameSize(value)],
        )}
      >
        {value}
      </dd>
    </div>
  );
}
