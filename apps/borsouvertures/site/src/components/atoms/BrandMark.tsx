const BRAND_MARK_PIXELS = 28;

// @AssetSource https://fontawesome.com/icons/chess-pawn CC-BY-4.0
const PAWN_PATH =
  'M215.5 224c29.2-18.4 48.5-50.9 48.5-88c0-57.4-46.6-104-104-104S56 78.6 56 136c0 37.1 19.4 69.6 48.5 88H96c-17.7 0-32 14.3-32 32c0 16.5 12.5 30 28.5 31.8L80 400h160l-12.5-112.2c16-1.8 28.5-15.3 28.5-31.8c0-17.7-14.3-32-32-32zM22.6 473.4c-4.2 4.2-6.6 10-6.6 16c0 12.5 10.1 22.6 22.6 22.6h242.7c12.5 0 22.6-10.1 22.6-22.6c0-6-2.4-11.8-6.6-16L256 432H64z';

// @FollowsBlueprint atom-plain
export function BrandMark() {
  return (
    <svg
      width={BRAND_MARK_PIXELS}
      height={BRAND_MARK_PIXELS}
      viewBox="0 0 64 64"
      className="shrink-0"
      aria-hidden="true"
    >
      <path d="M0 0h64v64H0z" className="fill-accent" />
      <path d="M8 12h32v52H8z" className="fill-page" />
      <path d="M40 12l16-8v60H40z" className="fill-ink" />
      <g transform="translate(8.64 14.848) scale(0.096)" className="fill-ink">
        <path d={PAWN_PATH} />
        <path d="M82 380h156l2 20v50H80v-50z" />
      </g>
    </svg>
  );
}
