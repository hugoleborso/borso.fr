interface ReceiptRowProps {
  readonly label: string;
  readonly value: string;
}

const ROW_CLASS =
  'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line py-2 short:py-1 last:border-b-0';

// @FollowsBlueprint atom-plain
export function ReceiptRow({ label, value }: ReceiptRowProps) {
  return (
    <div className={ROW_CLASS}>
      <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-3">{label}</dt>
      <dd className="m-0 text-right text-[15px] font-semibold [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}
