interface ArchiveBannerProps {
  readonly backHref: string;
  readonly backLabel: string;
  readonly title: string;
}

// @FollowsBlueprint atom-plain
export function ArchiveBanner({ backHref, backLabel, title }: ArchiveBannerProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-2 border-ink bg-ink px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-paper">
      <a href={backHref} className="flex min-h-11 items-center text-paper underline">
        {`← ${backLabel}`}
      </a>
      <span className="min-w-0 break-words text-right">{title}</span>
    </div>
  );
}
