const DIGEST_FACTOR = 31;
const DIGEST_MODULUS = 2_147_483_647;
const COORDINATE_PRECISION = 1_000_000;

interface DigestedTrack {
  readonly distanceMeters: number;
  readonly elevationGainMeters: number;
  readonly trackJson: {
    readonly points: readonly { readonly lat: number; readonly lng: number }[];
  };
}

// @FollowsBlueprint domain-shared-selection
export function digestTrack({
  distanceMeters,
  elevationGainMeters,
  trackJson,
}: DigestedTrack): number {
  return [
    distanceMeters,
    elevationGainMeters,
    ...trackJson.points.flatMap(({ lat, lng }) => [lat, lng]),
  ].reduce(
    (digest, figure) =>
      (digest * DIGEST_FACTOR + Math.abs(Math.round(figure * COORDINATE_PRECISION))) %
      DIGEST_MODULUS,
    0,
  );
}
