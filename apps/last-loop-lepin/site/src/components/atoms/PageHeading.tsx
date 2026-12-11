interface PageHeadingProps {
  readonly eyebrow: string;
  readonly title: string;
}

// @FollowsBlueprint atom-plain
export function PageHeading({ eyebrow, title }: PageHeadingProps) {
  return (
    <header className="flex flex-col gap-2">
      <span className="font-mono text-[12px] font-semibold uppercase tracking-[2px]">
        {eyebrow}
      </span>
      <h1 className="m-0 font-display text-[40px] font-black uppercase leading-[0.92] [overflow-wrap:anywhere] sm:text-[52px]">
        {title}
      </h1>
    </header>
  );
}
