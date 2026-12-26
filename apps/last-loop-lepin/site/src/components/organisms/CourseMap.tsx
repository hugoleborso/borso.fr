import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import L from 'leaflet';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatLocaleKilometres } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import type { RaceEditionDto, RankedRunnerDto, StationDto } from '../../lib/race.types';
import { recordDiagnosticEvent } from '../../observability/sentry';
import { Show } from '../atoms/Show';
import {
  type BasemapId,
  measureLinesBounds,
  pairCoordinates,
  readSavedBasemap,
  TOPO_FALLBACK_TILE_SOURCES,
  selectTileSource,
  writeSavedBasemap,
} from './basemap.utils';
import { BasemapSwitcher } from './BasemapSwitcher';
import { CreditedMapFrame } from './CreditedMapFrame';
import {
  listRunnerMarkers,
  listStationMarkers,
  selectProjectionMode,
} from './course-map-markers.core';

interface CourseMapProps {
  readonly edition: RaceEditionDto;
  readonly ranked: readonly RankedRunnerDto[];
  readonly now: Date;
  readonly stations?: readonly StationDto[];
  readonly observedFractions?: ReadonlyMap<string, number>;
  readonly onPickRunner?: (runnerSlug: string) => void;
}

const NO_STATION_MARKERS: readonly StationDto[] = [];
const NO_OBSERVATIONS: ReadonlyMap<string, number> = new Map();
const STATION_ICON_PX = 14;
const START_ICON_PX = 16;
const RUNNER_ICON_PX = 28;
const HALF = 0.5;

function centredMarker(
  position: L.LatLngTuple,
  html: string,
  sizePx: number,
  title: string,
): L.Marker {
  const half = sizePx * HALF;
  const icon = L.divIcon({
    className: 'bg-transparent border-0',
    html: `<div class="contents" data-floats-over>${html}</div>`,
    iconSize: [sizePx, sizePx],
    iconAnchor: [half, half],
  });
  return L.marker(position, { icon, title });
}
const STATION_DOT_CLASS = 'block h-3.5 w-3.5 rotate-45 border-2 border-ink bg-card';

const ZOOM_LEVELS_PAST_TRACK = 3;
const PAST_CONTOURS_CLASS = 'is-past-contours';
const OVERLAY_TILE_BUFFER_ROWS = 4;
const MAXIMUM_ZOOM = 20;
const BASEMAP_PANE = 'basemap';
const BASEMAP_PANE_Z_INDEX = '250';
const MINOR_CONTOUR_WEIGHT = 0.8;
const MAJOR_CONTOUR_WEIGHT = 1.4;
const TRACK_COLOR = 'var(--color-accent)';
const TRACK_WEIGHT = 4;
const TRACK_OPACITY = 0.9;
const FIT_BOUNDS_PADDING_PX = 24;
const FIT_BOUNDS_PADDING: L.PointTuple = [FIT_BOUNDS_PADDING_PX, FIT_BOUNDS_PADDING_PX];
const START_DOT_CLASS =
  'block w-3.5 h-3.5 rounded-full bg-ink border-2 border-bg shadow-[0_0_0_1px_var(--color-ink)]';

interface BasemapLabels {
  readonly ign: string;
  readonly topo: string;
}

type ContourLines = Readonly<Record<'minor' | 'major' | 'lake', readonly (readonly number[])[]>>;

async function loadContourLines(): Promise<ContourLines> {
  const contoursModule = await import('../../assets/lepin-contours.json');
  return contoursModule.default;
}

function drawContours(layer: L.LayerGroup, contours: ContourLines, attribution: string): void {
  const shared = { pane: BASEMAP_PANE, interactive: false, attribution } as const;
  L.polygon(contours.lake.map(pairCoordinates), { ...shared, className: 'contour-lake' }).addTo(
    layer,
  );
  L.polyline(contours.minor.map(pairCoordinates), {
    ...shared,
    className: 'contour-minor',
    weight: MINOR_CONTOUR_WEIGHT,
  }).addTo(layer);
  L.polyline(contours.major.map(pairCoordinates), {
    ...shared,
    className: 'contour-major',
    weight: MAJOR_CONTOUR_WEIGHT,
  }).addTo(layer);
}

function capZoomOut(map: L.Map, trackBounds: L.LatLngBounds): void {
  const frame = map.getSize();
  if (frame.x === 0 || frame.y === 0) return;
  map.setMinZoom(map.getBoundsZoom(trackBounds) - ZOOM_LEVELS_PAST_TRACK);
}

function markPastContours(map: L.Map, container: HTMLElement, drawn: L.LatLngBounds | null): void {
  const isPast = drawn !== null && !drawn.contains(map.getBounds());
  container.classList.toggle(PAST_CONTOURS_CLASS, isPast);
}

function fitTrack(map: L.Map, latLngs: readonly L.LatLngTuple[]): void {
  const frame = map.getSize();
  if (frame.x === 0 || frame.y === 0) return;
  map.fitBounds(L.latLngBounds([...latLngs]), { padding: FIT_BOUNDS_PADDING, animate: false });
}

interface BasemapTarget {
  readonly layer: L.LayerGroup;
  readonly readChosenBasemap: () => BasemapId | null;
  readonly onDrawnBoundsChange: (bounds: L.LatLngBounds | null) => void;
}

function drawBasemap(target: BasemapTarget, basemap: BasemapId, labels: BasemapLabels): void {
  const { layer } = target;
  layer.clearLayers();
  const source = selectTileSource(basemap);
  if (source === null) {
    for (const source of TOPO_FALLBACK_TILE_SOURCES) {
      L.tileLayer(source.urlTemplate, {
        pane: BASEMAP_PANE,
        className: source.className,
        updateWhenIdle: false,
        keepBuffer: OVERLAY_TILE_BUFFER_ROWS,
        maxNativeZoom: source.maxNativeZoom,
        maxZoom: MAXIMUM_ZOOM,
        attribution: labels.ign,
      }).addTo(layer);
    }
    void loadContourLines().then((contours) => {
      if (target.readChosenBasemap() !== 'topo') return;
      const drawnBounds = measureLinesBounds([...contours.minor, ...contours.major]);
      const frame = drawnBounds === null ? null : L.latLngBounds(drawnBounds);
      const backdrop = {
        pane: BASEMAP_PANE,
        className: 'contour-backdrop',
        stroke: false,
        interactive: false,
      };
      if (frame !== null) L.rectangle(frame, backdrop).addTo(layer);
      drawContours(layer, contours, labels.topo);
      target.onDrawnBoundsChange(frame);
    });
    return;
  }
  target.onDrawnBoundsChange(null);
  L.tileLayer(source.urlTemplate, {
    maxNativeZoom: source.maxNativeZoom,
    maxZoom: MAXIMUM_ZOOM,
    attribution: labels.ign,
  }).addTo(layer);
}

export function CourseMap({
  edition,
  ranked,
  now,
  stations = NO_STATION_MARKERS,
  observedFractions = NO_OBSERVATIONS,
  onPickRunner,
}: CourseMapProps) {
  const { t, i18n } = useTranslation();
  const runnerLayerRef = useRef<L.LayerGroup | null>(null);
  const basemapTargetRef = useRef<BasemapTarget | null>(null);
  const [basemap, setBasemap] = useState<BasemapId>(() => readSavedBasemap(deviceStorage));
  const chosenBasemapRef = useRef<BasemapId>(basemap);
  const points = edition.gpx.trackJson.points;
  const startLat = edition.gpx.startLatLng.lat;
  const startLng = edition.gpx.startLatLng.lng;
  const startMarkerTitle = t('course-map.start-marker');
  const ignAttribution = t('course-map.attribution-ign');
  const topoAttribution = t('course-map.attribution-topo');

  /**
   * @Blueprint organism-imperative-bridge
   * @BlueprintName Organism Bridging An Imperative Library
   * @BlueprintUsage Use for a third party library that owns a DOM node and needs to be created and torn down with it.
   * @BlueprintDescription Builds the Leaflet map inside a ref callback that returns its own cleanup, which React calls when the node goes away, so the map's lifecycle follows the element rather than a mount effect. The callback is wrapped in `useCallback` over the values the map is built from, so a re-render with the same track does not tear the map down and rebuild it.
   */
  const attachMap = useCallback(
    (container: HTMLDivElement) => {
      const latLngs: L.LatLngTuple[] = points.map((point) => [point.lat, point.lng]);
      const trackBounds = L.latLngBounds(latLngs);
      const map = L.map(container, {
        attributionControl: true,
        zoomControl: true,
        maxZoom: MAXIMUM_ZOOM,
      });
      map.createPane(BASEMAP_PANE).style.zIndex = BASEMAP_PANE_Z_INDEX;
      let drawnBounds: L.LatLngBounds | null = null;
      let isAttached = true;
      let isWholeTrackShown = true;
      let isMovedByCode = false;
      const moveByCode = (move: () => void) => {
        isMovedByCode = true;
        move();
        isMovedByCode = false;
      };
      map.on('dragstart', () => {
        isWholeTrackShown = false;
      });
      map.on('zoomstart', () => {
        if (!isMovedByCode) isWholeTrackShown = false;
      });
      map.on('move', () => {
        markPastContours(map, container, drawnBounds);
      });
      const basemapTarget: BasemapTarget = {
        layer: L.layerGroup().addTo(map),
        readChosenBasemap: () => (isAttached ? chosenBasemapRef.current : null),
        onDrawnBoundsChange: (bounds) => {
          drawnBounds = bounds;
          markPastContours(map, container, bounds);
        },
      };
      basemapTargetRef.current = basemapTarget;
      L.polyline(latLngs, {
        color: TRACK_COLOR,
        weight: TRACK_WEIGHT,
        opacity: TRACK_OPACITY,
      }).addTo(map);
      const startHtml = `<span class="${START_DOT_CLASS}"></span>`;
      centredMarker([startLat, startLng], startHtml, START_ICON_PX, startMarkerTitle).addTo(map);
      const stationHtml = `<span class="${STATION_DOT_CLASS}"></span>`;
      for (const { position, name } of listStationMarkers(points, stations)) {
        centredMarker([position.lat, position.lng], stationHtml, STATION_ICON_PX, name).addTo(map);
      }
      runnerLayerRef.current = L.layerGroup().addTo(map);
      moveByCode(() => {
        map.fitBounds(latLngs, { padding: FIT_BOUNDS_PADDING });
        capZoomOut(map, trackBounds);
      });
      drawBasemap(basemapTarget, chosenBasemapRef.current, {
        ign: ignAttribution,
        topo: topoAttribution,
      });
      const frameWatcher = new ResizeObserver(() => {
        moveByCode(() => {
          map.invalidateSize({ animate: false });
          if (isWholeTrackShown) fitTrack(map, latLngs);
          capZoomOut(map, trackBounds);
        });
      });
      frameWatcher.observe(container);
      return () => {
        isAttached = false;
        frameWatcher.disconnect();
        map.remove();
        runnerLayerRef.current = null;
        basemapTargetRef.current = null;
      };
    },
    [points, stations, startLat, startLng, startMarkerTitle, ignAttribution, topoAttribution],
  );

  const chooseBasemap = (next: BasemapId) => {
    setBasemap(next);
    chosenBasemapRef.current = next;
    writeSavedBasemap(deviceStorage, next);
    for (const target of listPresent(basemapTargetRef.current)) {
      drawBasemap(target, next, { ign: ignAttribution, topo: topoAttribution });
    }
  };

  // @FollowsBlueprint lint-exception
  // eslint-disable-next-line borso/no-use-effect -- Leaflet owns the map instance lifecycle, so each standings tick has to be pushed into its layer group by hand.
  useEffect(() => {
    for (const layer of listPresent(runnerLayerRef.current)) {
      layer.clearLayers();
      recordDiagnosticEvent('course_map', 'runner_positions_projected', {
        mode: selectProjectionMode(edition.gpx.trackJson.pointTimeFractions),
      });
      for (const marker of listRunnerMarkers(edition, ranked, now.getTime(), observedFractions)) {
        const title = t(marker.titleKey, { ...marker.titleParameters });
        const runnerPosition: L.LatLngTuple = [marker.position.lat, marker.position.lng];
        centredMarker(runnerPosition, marker.avatarHtml, RUNNER_ICON_PX, title)
          .on('click', () => {
            onPickRunner?.(marker.runnerSlug);
          })
          .addTo(layer);
      }
    }
  }, [edition, ranked, now, observedFractions, t, onPickRunner]);

  const distance = t('common.distance', {
    kilometres: formatLocaleKilometres(edition.gpx.distanceMeters, i18n.language),
  });

  return (
    <>
      <Show when={points.length === 0}>
        <div className="flex h-full items-center px-5 py-4 text-ink-3">
          {t('course-map.track-pending')}
        </div>
      </Show>
      <Show when={points.length > 0}>
        <CreditedMapFrame>
          <div
            ref={attachMap}
            className="course-map absolute inset-0"
            role="img"
            aria-label={t('course-map.aria-label', { distance })}
          />
          <BasemapSwitcher
            selected={basemap}
            center={edition.gpx.startLatLng}
            onSelect={chooseBasemap}
          />
        </CreditedMapFrame>
      </Show>
    </>
  );
}
