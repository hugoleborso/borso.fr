interface StampMarkProps {
  readonly children: string;
}

// @FollowsBlueprint atom-plain
export function StampMark({ children }: StampMarkProps) {
  return (
    <span className="inline-block -rotate-[7deg] rounded-md border-[3px] border-bottle px-3 py-1 font-tape text-2xl font-extrabold tracking-[0.14em] whitespace-nowrap text-bottle uppercase outline-1 -outline-offset-[6px] outline-bottle motion-safe:animate-stamp">
      {children}
    </span>
  );
}
