import { describe, expect, it } from 'vitest';
import { buildProfileGeometry, chooseAltitudeScale } from './elevation-profile.utils';

const PROFILE_WIDTH = 200;
const PROFILE_HEIGHT = 100;
const TOP_MARGIN = PROFILE_HEIGHT * 0.05;
const PLOT_FLOOR = PROFILE_HEIGHT * (1 - 0.03);
const PLOT_HEIGHT = PLOT_FLOOR - TOP_MARGIN;
const CLIMB_FLOOR = 50;
const CLIMB_CEILING = 300;

function climbY(elevation: number): number {
  return PLOT_FLOOR - ((elevation - CLIMB_FLOOR) / (CLIMB_CEILING - CLIMB_FLOOR)) * PLOT_HEIGHT;
}

// @FollowsBlueprint test-pure-unit
describe('buildProfileGeometry', () => {
  it('returns a well-formed baseline geometry with no NaN coordinates for an empty series', () => {
    const geometry = buildProfileGeometry([], [], PROFILE_WIDTH, PROFILE_HEIGHT);
    expect(geometry.areaPolygonPoints).toBe(
      `0,${PROFILE_HEIGHT} ${PROFILE_WIDTH},${PROFILE_HEIGHT}`,
    );
    expect(geometry.linePolylinePoints).toBe('');
    expect(geometry.yAt(0)).toBe(PROFILE_HEIGHT / 2);
    expect(geometry.yAt(0.5)).toBe(PROFILE_HEIGHT / 2);
    expect(geometry.width).toBe(PROFILE_WIDTH);
    expect(geometry.height).toBe(PROFILE_HEIGHT);
  });

  it('flat profile: every Y, in yAt and in the polyline alike, sits on one line inside the canvas (no divide-by-zero)', () => {
    const geometry = buildProfileGeometry(
      [100, 100, 100],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    expect(geometry.yAt(0)).toBeCloseTo(TOP_MARGIN, 5);
    expect(geometry.yAt(0.5)).toBeCloseTo(TOP_MARGIN, 5);
    expect(geometry.yAt(1)).toBeCloseTo(TOP_MARGIN, 5);
    const yCoords = geometry.linePolylinePoints
      .split(' ')
      .map((pair) => Number.parseFloat(pair.split(',')[1] ?? '0'));
    for (const y of yCoords) {
      expect(y).toBeCloseTo(TOP_MARGIN, 5);
    }
  });

  it('monotonic climb: the lowest elevation sits above the gridline below it and the highest 5 % below the top', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 300],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    expect(geometry.yAt(0)).toBeCloseTo(climbY(100), 5);
    expect(geometry.yAt(1)).toBeCloseTo(TOP_MARGIN, 5);
  });

  it('draws a gridline every 50 m from the round altitude below the lowest sample up to the top', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 300],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    expect(geometry.gridlines.map((gridline) => gridline.altitudeMetres)).toEqual([
      50, 100, 150, 200, 250, 300,
    ]);
    expect(geometry.gridlines[0]?.y).toBeCloseTo(PLOT_FLOOR, 5);
    expect(geometry.gridlines[0]?.y).toBeLessThan(PROFILE_HEIGHT);
    expect(geometry.gridlines[1]?.y).toBeCloseTo(climbY(100), 5);
    expect(geometry.gridlines[5]?.y).toBeCloseTo(TOP_MARGIN, 5);
  });

  it('draws no gridline for an empty series', () => {
    expect(buildProfileGeometry([], [], PROFILE_WIDTH, PROFILE_HEIGHT).gridlines).toEqual([]);
  });

  it('caps the 2026 loop at a tenfold vertical exaggeration, so its 243 m of relief fills well under the height', () => {
    const viewBoxWidth = 480;
    const viewBoxHeight = 440;
    const geometry = buildProfileGeometry(
      [379, 622, 379],
      [0, 3264, 6528],
      viewBoxWidth,
      viewBoxHeight,
    );
    const peakHeightFraction = (viewBoxHeight - geometry.yAt(0.5)) / viewBoxHeight;
    expect(peakHeightFraction).toBeCloseTo(0.568, 3);
    expect(geometry.gridlines.map((gridline) => gridline.altitudeMetres)).toEqual([
      300, 400, 500, 600, 700, 800,
    ]);
  });

  it('V-shape: yAt(0.5) hits the lowest elevation, lower on the canvas than the sides, SVG Y being inverted', () => {
    const geometry = buildProfileGeometry(
      [300, 100, 300],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    expect(geometry.yAt(0.5)).toBeCloseTo(climbY(100), 5);
  });

  it('large N: a 50-sample sine profile, whose min differs from its max, yields N + 2 polygon vertices (bottom-left, samples, bottom-right)', () => {
    const elevations: number[] = [];
    const cumulative: number[] = [];
    for (let index = 0; index < 50; index += 1) {
      elevations.push(400 + Math.sin(index / 5) * 100);
      cumulative.push(index * 100);
    }
    const geometry = buildProfileGeometry(elevations, cumulative, PROFILE_WIDTH, PROFILE_HEIGHT);
    const vertexCount = geometry.areaPolygonPoints.split(' ').length;
    expect(vertexCount).toBe(elevations.length + 2);
  });

  it('yAt(0) returns the y of the first elevation sample', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 300],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    expect(geometry.yAt(0)).toBeCloseTo(climbY(100), 5);
  });

  it('yAt(1) returns the y of the last elevation sample', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 300],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    expect(geometry.yAt(1)).toBeCloseTo(TOP_MARGIN, 5);
  });

  it('yAt(0.25) lerps to elevation 150, halfway between the two surrounding samples of [100, 200, 300]', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 300],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    expect(geometry.yAt(0.25)).toBeCloseTo(climbY(150), 5);
  });

  it('yAt(0.75) lerps to elevation 250 from the sample before it, not from the start of the track', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 300],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    expect(geometry.yAt(0.75)).toBeCloseTo(climbY(250), 5);
  });

  it('spreads the samples across the full width', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 300],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    const xCoords = geometry.linePolylinePoints
      .split(' ')
      .map((pair) => Number.parseFloat(pair.split(',')[0] ?? ''));
    expect(xCoords).toEqual([0, PROFILE_WIDTH / 2, PROFILE_WIDTH]);
  });

  it('pins every sample of a zero-length track at x = 0 rather than NaN', () => {
    const geometry = buildProfileGeometry([100, 200], [0, 0], PROFILE_WIDTH, PROFILE_HEIGHT);
    const xCoords = geometry.linePolylinePoints
      .split(' ')
      .map((pair) => Number.parseFloat(pair.split(',')[0] ?? ''));
    expect(xCoords).toEqual([0, 0]);
  });

  it('takes the first sample reaching the target when several share a distance, so 0.5 reads 200 and not 400', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 400, 300],
      [0, 50, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    const fractionFor200 = (200 - 50) / (400 - 50);
    expect(geometry.yAt(0.5)).toBeCloseTo(PLOT_FLOOR - fractionFor200 * PLOT_HEIGHT, 5);
  });

  it('reads the very last sample at fraction 1 when the track ends on a repeated distance, so 1 reads 300 and not the 400 before it', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 400, 300],
      [0, 50, 100, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    const fractionFor300 = (300 - 50) / (400 - 50);
    expect(geometry.yAt(1)).toBeCloseTo(PLOT_FLOOR - fractionFor300 * PLOT_HEIGHT, 5);
  });

  it('clamps fraction outside [0, 1]', () => {
    const geometry = buildProfileGeometry(
      [100, 200, 300],
      [0, 50, 100],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    expect(geometry.yAt(-1)).toBeCloseTo(geometry.yAt(0), 9);
    expect(geometry.yAt(2)).toBeCloseTo(geometry.yAt(1), 9);
  });

  it('single-point series: the elevation span is zero, so the point sits one 10 m gridline above the floor', () => {
    const geometry = buildProfileGeometry([500], [0], PROFILE_WIDTH, PROFILE_HEIGHT);
    expect(geometry.yAt(0)).toBeCloseTo(TOP_MARGIN, 5);
    expect(geometry.yAt(0.5)).toBeCloseTo(TOP_MARGIN, 5);
    expect(geometry.gridlines.map((gridline) => gridline.altitudeMetres)).toEqual([490, 500]);
  });

  it('zero-length track, every cumulative at 0: yAt returns the first sample y instead of dividing by zero', () => {
    const geometry = buildProfileGeometry([100, 200], [0, 0], PROFILE_WIDTH, PROFILE_HEIGHT);
    const fractionFor100 = (100 - 80) / (200 - 80);
    expect(geometry.yAt(0.5)).toBeCloseTo(PLOT_FLOOR - fractionFor100 * PLOT_HEIGHT, 5);
  });

  it('truncates at the shorter input when cumulativeDistances is shorter than pointElevations, dropping the trailing elevations', () => {
    const geometry = buildProfileGeometry([100, 200, 300], [0, 50], PROFILE_WIDTH, PROFILE_HEIGHT);
    expect(geometry.linePolylinePoints.split(' ')).toHaveLength(2);
  });

  it('non-monotonic cumulative: yAt falls back to the last sample when no later sample reaches the target distance', () => {
    const geometry = buildProfileGeometry(
      [100, 300, 500],
      [100, 50, 25],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    const fallback = geometry.yAt(0.9);
    expect(Number.isFinite(fallback)).toBe(true);
    expect(fallback).toBeCloseTo(TOP_MARGIN, 5);
  });

  it('non-monotonic cumulative: the fraction-0 short-circuit reads the first sample rather than extrapolating backwards to the last', () => {
    const geometry = buildProfileGeometry(
      [100, 300, 500],
      [100, 50, 25],
      PROFILE_WIDTH,
      PROFILE_HEIGHT,
    );
    const fractionFor100 = (100 - 0) / (500 - 0);
    expect(geometry.yAt(0)).toBeCloseTo(PLOT_FLOOR - fractionFor100 * PLOT_HEIGHT, 5);
  });
});

describe('chooseAltitudeScale', () => {
  const LOOP_2026 = {
    minElevation: 379,
    maxElevation: 622,
    totalDistance: 6528,
    width: 480,
    plotHeight: 418,
  };

  it('stretches a gentle loop to a span of one tenth of its horizontal metres per unit, from the round altitude below it', () => {
    const scale = chooseAltitudeScale(LOOP_2026);
    const tenfoldSpan = ((6528 / 480) * 418) / 10;
    expect(scale.floorMetres).toBe(300);
    expect(scale.stepMetres).toBe(100);
    expect(scale.ceilingMetres).toBeCloseTo(300 + tenfoldSpan, 5);
  });

  it('keeps the relief itself when it is steeper than the cap, topping out at the highest sample', () => {
    const scale = chooseAltitudeScale({ ...LOOP_2026, totalDistance: 1000 });
    expect(scale.ceilingMetres).toBe(622);
  });

  it('puts the floor one step below a lowest sample that lands on a gridline', () => {
    const scale = chooseAltitudeScale({ ...LOOP_2026, minElevation: 400 });
    expect(scale.floorMetres).toBe(300);
  });

  it('picks the finest step that keeps the span within six intervals', () => {
    const flatTrack = { totalDistance: 0, width: 480, plotHeight: 418 };
    expect(
      chooseAltitudeScale({ ...flatTrack, minElevation: 100, maxElevation: 160 }).stepMetres,
    ).toBe(10);
    expect(
      chooseAltitudeScale({ ...flatTrack, minElevation: 100, maxElevation: 161 }).stepMetres,
    ).toBe(20);
    expect(
      chooseAltitudeScale({ ...flatTrack, minElevation: 0, maxElevation: 3000 }).stepMetres,
    ).toBe(500);
    expect(
      chooseAltitudeScale({ ...flatTrack, minElevation: 0, maxElevation: 3001 }).stepMetres,
    ).toBe(1000);
  });
});
