const Y_TOP_MARGIN_FRACTION = 0.05;
const Y_BOTTOM_MARGIN_FRACTION = 0.03;
const VERTICAL_MIDPOINT_FRACTION = 0.5;
const MAXIMUM_VERTICAL_EXAGGERATION = 10;
const MAXIMUM_GRIDLINE_INTERVALS = 6;
const TEN_METRES = 10;
const TWENTY_METRES = 20;
const FIFTY_METRES = 50;
const ONE_HUNDRED_METRES = 100;
const TWO_HUNDRED_METRES = 200;
const FIVE_HUNDRED_METRES = 500;
const GRIDLINE_STEPS_METRES: readonly number[] = [
  TEN_METRES,
  TWENTY_METRES,
  FIFTY_METRES,
  ONE_HUNDRED_METRES,
  TWO_HUNDRED_METRES,
  FIVE_HUNDRED_METRES,
];
const WIDEST_GRIDLINE_STEP_METRES = 1000;

interface AltitudeGridline {
  readonly altitudeMetres: number;
  readonly y: number;
}

interface AltitudeScale {
  readonly floorMetres: number;
  readonly ceilingMetres: number;
  readonly stepMetres: number;
}

export interface ProfileGeometry {
  readonly areaPolygonPoints: string;
  readonly linePolylinePoints: string;
  readonly gridlines: readonly AltitudeGridline[];
  readonly yAt: (distanceFraction: number) => number;
  readonly width: number;
  readonly height: number;
}

interface AltitudeScaleInputs {
  readonly minElevation: number;
  readonly maxElevation: number;
  readonly totalDistance: number;
  readonly width: number;
  readonly plotHeight: number;
}

function chooseGridlineStep(spanMetres: number): number {
  const fitting = GRIDLINE_STEPS_METRES.find(
    (step) => spanMetres <= step * MAXIMUM_GRIDLINE_INTERVALS,
  );
  return fitting ?? WIDEST_GRIDLINE_STEP_METRES;
}

// @FollowsBlueprint utils-geometry
export function chooseAltitudeScale(inputs: AltitudeScaleInputs): AltitudeScale {
  const { minElevation, maxElevation, totalDistance, width, plotHeight } = inputs;
  const metresPerUnitAcross = totalDistance / width;
  const minimumSpan = (metresPerUnitAcross * plotHeight) / MAXIMUM_VERTICAL_EXAGGERATION;
  const stepMetres = chooseGridlineStep(Math.max(maxElevation - minElevation, minimumSpan));
  const floorMetres = Math.ceil(minElevation / stepMetres) * stepMetres - stepMetres;
  const ceilingMetres = floorMetres + Math.max(maxElevation - floorMetres, minimumSpan);
  return { floorMetres, ceilingMetres, stepMetres };
}

function listGridlineAltitudes(scale: AltitudeScale): readonly number[] {
  const intervalCount = Math.floor((scale.ceilingMetres - scale.floorMetres) / scale.stepMetres);
  const altitudes: number[] = [];
  for (let index = 0; index <= intervalCount; index += 1) {
    altitudes.push(scale.floorMetres + index * scale.stepMetres);
  }
  return altitudes;
}

interface Sample {
  readonly elevation: number;
  readonly cumulative: number;
}

function zipSamples(
  pointElevations: readonly number[],
  cumulativeDistances: readonly number[],
): readonly Sample[] {
  const samples: Sample[] = [];
  const cumulativeIterator = cumulativeDistances[Symbol.iterator]();
  for (const elevation of pointElevations) {
    const cursor = cumulativeIterator.next();
    if (cursor.done === true) break;
    samples.push({ elevation, cumulative: cursor.value });
  }
  return samples;
}

interface SampleStats {
  readonly firstSample: Sample;
  readonly lastSample: Sample;
  readonly minElevation: number;
  readonly maxElevation: number;
  readonly totalDistance: number;
}

function summarise(samples: readonly Sample[]): SampleStats | null {
  const firstSample = samples[0];
  if (firstSample === undefined) return null;
  let lastSample = firstSample;
  let minElevation = firstSample.elevation;
  let maxElevation = firstSample.elevation;
  let totalDistance = 0;
  for (const sample of samples) {
    lastSample = sample;
    minElevation = Math.min(minElevation, sample.elevation);
    maxElevation = Math.max(maxElevation, sample.elevation);
    totalDistance = Math.max(totalDistance, sample.cumulative);
  }
  return { firstSample, lastSample, minElevation, maxElevation, totalDistance };
}

// @FollowsBlueprint utils-geometry
export function buildProfileGeometry(
  pointElevations: readonly number[],
  cumulativeDistances: readonly number[],
  width: number,
  height: number,
): ProfileGeometry {
  const samples = zipSamples(pointElevations, cumulativeDistances);
  const midLineY = height * VERTICAL_MIDPOINT_FRACTION;
  const bottomLeftCorner = `0,${height}`;
  const bottomRightCorner = `${width},${height}`;
  const stats = summarise(samples);
  if (stats === null) {
    return {
      areaPolygonPoints: `${bottomLeftCorner} ${bottomRightCorner}`,
      linePolylinePoints: '',
      gridlines: [],
      yAt: () => midLineY,
      width,
      height,
    };
  }
  const { firstSample, lastSample, minElevation, maxElevation, totalDistance } = stats;
  const plotHeight = height * (1 - Y_TOP_MARGIN_FRACTION - Y_BOTTOM_MARGIN_FRACTION);
  const plotFloorY = height * (1 - Y_BOTTOM_MARGIN_FRACTION);
  const scale = chooseAltitudeScale({
    minElevation,
    maxElevation,
    totalDistance,
    width,
    plotHeight,
  });
  const scaleSpan = scale.ceilingMetres - scale.floorMetres;

  function yForElevation(elevation: number): number {
    const heightAbovePlotFloor = ((elevation - scale.floorMetres) / scaleSpan) * plotHeight;
    return plotFloorY - heightAbovePlotFloor;
  }

  function xForCumulative(cumulative: number): number {
    if (totalDistance === 0) return 0;
    return (cumulative / totalDistance) * width;
  }

  const linePieces: string[] = [];
  for (const sample of samples) {
    linePieces.push(`${xForCumulative(sample.cumulative)},${yForElevation(sample.elevation)}`);
  }
  const linePolylinePoints = linePieces.join(' ');
  const areaPolygonPoints = `${bottomLeftCorner} ${linePolylinePoints} ${bottomRightCorner}`;

  function yAt(distanceFraction: number): number {
    if (totalDistance === 0) {
      return yForElevation(firstSample.elevation);
    }
    const clamped = Math.max(0, Math.min(1, distanceFraction));
    if (clamped === 0) return yForElevation(firstSample.elevation);
    if (clamped === 1) return yForElevation(lastSample.elevation);
    const targetDistance = clamped * totalDistance;
    let previousSample = firstSample;
    let foundSample = lastSample;
    let isFoundSegment = false;
    let isFirstIteration = true;
    for (const sample of samples) {
      if (isFirstIteration) {
        isFirstIteration = false;
        continue;
      }
      if (sample.cumulative < targetDistance) {
        previousSample = sample;
        continue;
      }
      foundSample = sample;
      isFoundSegment = true;
      break;
    }
    if (!isFoundSegment) return yForElevation(lastSample.elevation);
    const segmentSpan = foundSample.cumulative - previousSample.cumulative;
    const localFraction = (targetDistance - previousSample.cumulative) / segmentSpan;
    const interpolatedElevation =
      previousSample.elevation + (foundSample.elevation - previousSample.elevation) * localFraction;
    return yForElevation(interpolatedElevation);
  }

  const gridlines = listGridlineAltitudes(scale).map((altitudeMetres) => ({
    altitudeMetres,
    y: yForElevation(altitudeMetres),
  }));

  return { areaPolygonPoints, linePolylinePoints, gridlines, yAt, width, height };
}
