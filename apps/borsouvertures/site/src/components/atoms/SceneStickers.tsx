const BURST = { squareCount: 3, firstTurn: 12, turn: 30 };
const BURST_TURNS = Array.from(
  { length: BURST.squareCount },
  (_, index) => BURST.firstTurn + index * BURST.turn,
);

// @FollowsBlueprint atom-generated-illustration
export function SceneStickers() {
  return (
    <svg
      viewBox="0 0 375 390"
      preserveAspectRatio="xMidYMax slice"
      className="block size-full"
      aria-hidden="true"
    >
      <rect
        x="6"
        y="64"
        width="363"
        height="322"
        rx="40"
        fill="none"
        strokeWidth="2"
        strokeDasharray="7 6"
        className="stroke-deep"
      />
      <g className="fill-shard-first origin-center [transform-box:fill-box] motion-safe:animate-[a-turn_40s_linear_infinite]">
        {BURST_TURNS.map((turn) => (
          <rect
            key={turn}
            x="32"
            y="192"
            width="158"
            height="158"
            rx="12"
            transform={`rotate(${String(turn)} 111 271)`}
          />
        ))}
      </g>
    </svg>
  );
}
