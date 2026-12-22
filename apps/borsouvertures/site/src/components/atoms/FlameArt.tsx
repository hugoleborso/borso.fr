const FIGURE_CLASS = 'origin-bottom [transform-box:fill-box]';
const OUTER_CLASS = FIGURE_CLASS + ' fill-flame-outer animate-flame-outer';
const INNER_CLASS = FIGURE_CLASS + ' fill-flame-inner animate-flame-inner';

// @FollowsBlueprint atom-plain
export function FlameArt() {
  return (
    <svg viewBox="0 0 64 64" className="block size-full overflow-visible" aria-hidden="true">
      <g className={OUTER_CLASS}>
        <circle cx="32" cy="42.1" r="18.9" />
        <polygon points="32,4.4 48.4,32.7 15.6,32.7" />
      </g>
      <g className={OUTER_CLASS}>
        <circle cx="16" cy="42" r="8" />
        <polygon points="16,26 22.9,38 9.1,38" />
      </g>
      <g className={INNER_CLASS}>
        <circle cx="32" cy="50.1" r="9.9" />
        <polygon points="32,30.2 40.6,45.1 23.4,45.1" />
      </g>
    </svg>
  );
}
