import type { JSX } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { GraphChip } from '../molecules/GraphChip';
import { KindLegend } from '../molecules/KindLegend';
import { QueryState } from '../molecules/QueryState';
import { SegmentedFilter } from '../molecules/SegmentedFilter';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { type AroundDrawing, useAroundCanvas } from '../../lib/around-canvas.hook';
import { DISPLAY_LOCALE } from '../../lib/calendar-day.utils';
import {
  type ClearZone,
  type DrawnLink,
  type DrawnNode,
  type GraphInstance,
  pinNeighbours,
} from '../../lib/graph-forces.adapter';
import { usePressGesture } from '../../lib/press-gesture.hook';
import { useGraph } from '../../lib/queries/brain.queries';
import { buildPageHref } from '../../lib/wikilinks.core';
import { joinRoleLine, selectPickedId } from './around-drawing.core';
import { listLegendKinds, projectAround, selectCentreNoticeKey } from './around-layout.core';
import { placeNeighbours, selectMetaKey } from './around-placement.core';
import { AroundSearch } from './AroundSearch';
import { selectNodeColorVariable, selectNodeTypeLabelKey } from './knowledge-graph.core';
import { NeighbourList } from './NeighbourList';

export interface AroundViewProps {
  readonly today: string;
  readonly focus: string | null;
  readonly onCentre: (pageId: string) => void;
}

type AroundMode = 'map' | 'list';

interface PushedData {
  readonly instance: GraphInstance;
  readonly data: { nodes: DrawnNode[]; links: DrawnLink[] };
}

const AROUND_MODES: readonly AroundMode[] = ['map', 'list'];
const MODE_LABEL_KEY = { map: 'graph.around.mode.map', list: 'graph.around.mode.list' } as const;
const EMPTY_GRAPH = { nodes: [], edges: [] };
const FIT_DURATION_MS = 400;
const FIT_PADDING_PX = 92;
const COLUMNS_ZOOM = 1;

// @FollowsBlueprint organism-imperative-bridge
export function AroundView({ today, focus, onCentre }: AroundViewProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const graph = useGraph(today);
  const [mode, setMode] = useState<AroundMode>('map');
  const [pickedState, setPickedState] = useState<string | null>(null);
  const drawingRef = useRef<AroundDrawing>({
    centreId: null,
    layout: placeNeighbours([], { width: 0, height: 0 }),
    placedById: new Map(),
    neighbourById: new Map(),
    pickedId: null,
    degrees: new Map(),
  });
  const zoneRef = useRef<ClearZone>({ shownIds: new Set(), radius: 0 });
  const pushedRef = useRef<PushedData | null>(null);
  const { attachGraph, instance, size } = useAroundCanvas(drawingRef, zoneRef);
  const loadedGraph = graph.data ?? EMPTY_GRAPH;
  const around = useMemo(
    () => projectAround(loadedGraph, focus, (key, values) => t(key, values ?? {}), DISPLAY_LOCALE),
    [loadedGraph, focus, t],
  );
  const drawnData = useMemo(
    () => ({
      nodes: loadedGraph.nodes.map((node): DrawnNode => ({ ...node })),
      links: loadedGraph.edges.map((edge): DrawnLink => ({ ...edge })),
    }),
    [loadedGraph],
  );
  const layout = useMemo(() => placeNeighbours(around.neighbours, size), [around, size]);
  const { centreId } = around;
  const centreNoticeKey = selectCentreNoticeKey(around.centre);
  const pickedId = selectPickedId(pickedState, centreId);
  const centreNode = loadedGraph.nodes.find((node) => node.id === centreId);
  const pickedNode = loadedGraph.nodes.find((node) => node.id === pickedId);
  const pickedNeighbour = pickedId === null ? undefined : around.neighbourById.get(pickedId);
  const isMap = mode === 'map';
  const centreOn = (pageId: string): void => {
    setPickedState(null);
    setMode('map');
    onCentre(pageId);
  };
  const centrePress = usePressGesture({
    onLongPress: () => {
      if (centreNode === undefined) return;
      openActionSheet({
        title: centreNode.title,
        subject: { kind: 'page', path: centreNode.id },
        actions: [
          {
            labelKey: 'discuss.action.open',
            icon: 'open',
            onSelect: () => void navigate(buildPageHref(centreNode.id)),
          },
        ],
      });
    },
  });

  // @FollowsBlueprint lint-exception
  // eslint-disable-next-line borso/no-use-effect -- force-graph owns its canvas and simulation, so each new centre, layout and pick has to be pushed into the instance by hand.
  useEffect(() => {
    if (instance === null) return;
    drawingRef.current = {
      centreId,
      layout,
      placedById: new Map(layout.placed.map((placed) => [placed.id, placed])),
      neighbourById: around.neighbourById,
      pickedId,
      degrees: around.degrees,
    };
    zoneRef.current = { shownIds: layout.shownIds, radius: layout.clearRadius };
    pinNeighbours(drawnData.nodes, centreId, layout.placed);
    const pushed = pushedRef.current;
    const isPushed = pushed?.instance === instance && pushed.data === drawnData;
    pushedRef.current = { instance, data: drawnData };
    if (isPushed) instance.d3ReheatSimulation();
    else instance.graphData(drawnData);
    instance
      .onNodeClick((node) => {
        if (node.id === centreId) return;
        setPickedState(node.id);
      })
      .onBackgroundClick(() => setPickedState(null));
    const isRing = layout.shape === 'ring';
    if (isRing) {
      instance.zoomToFit(
        FIT_DURATION_MS,
        FIT_PADDING_PX,
        (node) => node.id === centreId || layout.shownIds.has(node.id),
      );
      return;
    }
    instance.centerAt(0, 0, FIT_DURATION_MS).zoom(COLUMNS_ZOOM, FIT_DURATION_MS);
  }, [instance, drawnData, around, centreId, layout, pickedId]);

  if (graph.data === undefined) {
    return <QueryState isPending={graph.isPending} onRetry={() => void graph.refetch()} />;
  }
  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="flex items-start gap-2">
        <AroundSearch
          nodes={loadedGraph.nodes}
          degrees={around.degrees}
          centreTitle={centreNode?.title ?? ''}
          onCentre={centreOn}
        />
        <div className="shrink-0">
          <SegmentedFilter
            label={t('graph.around.mode-label')}
            options={AROUND_MODES.map((value) => ({ value, label: t(MODE_LABEL_KEY[value]) }))}
            selected={mode}
            onSelected={setMode}
          />
        </div>
      </div>
      {centreNoticeKey === null ? null : (
        <p className="m-0 py-4 text-body-sm text-ink-muted">{t(centreNoticeKey)}</p>
      )}
      <KindLegend
        label={t('graph.around.legend')}
        entries={listLegendKinds(loadedGraph.nodes, centreId, layout.shownIds).map((kind) => ({
          kind,
          label: t(selectNodeTypeLabelKey(kind)),
          colorVariable: selectNodeColorVariable(kind),
        }))}
        closedLinkLabel={t('graph.around.closed-link')}
      />
      {isMap ? (
        <div className="relative min-h-0 flex-1 -mx-4 border-t border-line overflow-hidden touch-none">
          <div ref={attachGraph} data-graph-canvas="" className="absolute inset-0" />
          <span className="absolute left-3 top-2 px-2 py-0.5 rounded-full bg-bg/85 font-mono text-caption text-ink-muted pointer-events-none">
            {t(selectMetaKey(layout), {
              total: layout.totalCount,
              closed: layout.closedCount,
              shown: layout.shownIds.size,
            })}
          </span>
        </div>
      ) : (
        <NeighbourList neighbours={around.neighbours} onCentre={centreOn} />
      )}
      <div className="flex flex-col gap-1.5 pt-2 pb-2 shrink-0">
        {centreNode === undefined ? null : (
          <GraphChip
            colorVariable={selectNodeColorVariable(centreNode.type)}
            title={centreNode.title}
            detail={t('graph.around.centre', { kind: t(selectNodeTypeLabelKey(centreNode.type)) })}
            href={buildPageHref(centreNode.id)}
            pressHandlers={centrePress.handlers}
          />
        )}
        {pickedNode === undefined ? null : (
          <GraphChip
            colorVariable={selectNodeColorVariable(pickedNode.type)}
            title={pickedNode.title}
            detail={
              pickedNeighbour === undefined
                ? t(selectNodeTypeLabelKey(pickedNode.type))
                : joinRoleLine(pickedNeighbour.role, pickedNeighbour.dateLine)
            }
            action={t('graph.around.recentre')}
            accessibleName={t('graph.around.recentre-name', { title: pickedNode.title })}
            onSelect={() => centreOn(pickedNode.id)}
          />
        )}
      </div>
    </div>
  );
}
