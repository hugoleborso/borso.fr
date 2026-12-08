import ForceGraph from 'force-graph';
import { type RefObject, useCallback, useState } from 'react';
import {
  cutRoleLine,
  fadeColor,
  placeLabel,
  selectLinkLook,
  selectNodeLook,
} from '../components/organisms/around-drawing.core';
import type { Neighbour } from '../components/organisms/around-layout.core';
import {
  type AroundLayout,
  type CanvasSize,
  cutLabel,
  type PlacedNeighbour,
} from '../components/organisms/around-placement.core';
import {
  selectLinkColorVariable,
  selectNodeColorVariable,
} from '../components/organisms/knowledge-graph.core';
import {
  arrangeAroundCentre,
  type ClearZone,
  type DrawnLink,
  type DrawnNode,
  type GraphInstance,
  readLinkEnds,
} from './graph-forces.adapter';

export interface AroundDrawing {
  readonly centreId: string | null;
  readonly layout: AroundLayout;
  readonly placedById: ReadonlyMap<string, PlacedNeighbour>;
  readonly neighbourById: ReadonlyMap<string, Neighbour>;
  readonly pickedId: string | null;
  readonly degrees: ReadonlyMap<string, number>;
}

export interface AroundCanvas {
  readonly attachGraph: (container: HTMLDivElement) => () => void;
  readonly instance: GraphInstance | null;
  readonly size: CanvasSize;
}

const TOUCH_TARGET_RADIUS = 12;
const LABEL_FONT_SIZE = 11;
const ROLE_FONT_SIZE = 9.5;
const ROLE_LINE_FACTOR = 1.15;
const LABEL_HALO_WIDTH = 3.5;
const OUTLINE_WIDTH = 2.4;
const FULL_CIRCLE = Math.PI + Math.PI;
const NODE_SIZE = 3;
const WARMUP_TICKS = 120;
const COOLDOWN_TICKS = 150;
const FONT_FAMILY = "'Atkinson Hyperlegible Next', -apple-system, system-ui, sans-serif";

function buildColorReader(probe: HTMLElement): (name: string) => string {
  const colors = new Map<string, string>();
  return (name) => {
    const known = colors.get(name);
    if (known !== undefined) return known;
    probe.style.setProperty('color', `var(${name})`);
    const value = getComputedStyle(probe).color;
    colors.set(name, value);
    return value;
  };
}

function paintNode(
  node: DrawnNode,
  context: CanvasRenderingContext2D,
  scale: number,
  draw: AroundDrawing,
  readColor: (name: string) => string,
): void {
  const point = { x: node.x ?? 0, y: node.y ?? 0 };
  const placed = draw.placedById.get(node.id);
  const look = selectNodeLook({
    isCentre: node.id === draw.centreId,
    isShown: placed !== undefined,
    isPicked: node.id === draw.pickedId,
    degree: draw.degrees.get(node.id) ?? 0,
  });
  Object.assign(context, {
    globalAlpha: look.opacity,
    fillStyle: readColor(selectNodeColorVariable(node.type)),
    strokeStyle: readColor('--color-ink'),
    lineWidth: OUTLINE_WIDTH / scale,
  });
  context.beginPath();
  context.arc(point.x, point.y, look.radius, 0, FULL_CIRCLE);
  context.fill();
  if (look.isOutlined) context.stroke();
  Object.assign(context, { globalAlpha: 1 });
  const neighbour = draw.neighbourById.get(node.id);
  if (placed === undefined || neighbour === undefined) return;
  const fontSize = LABEL_FONT_SIZE / scale;
  const label = placeLabel(point, placed, look.radius, fontSize, scale);
  const shownCount = draw.layout.shownIds.size;
  Object.assign(context, {
    font: `600 ${String(fontSize)}px ${FONT_FAMILY}`,
    textAlign: label.align,
    textBaseline: 'top',
    lineWidth: LABEL_HALO_WIDTH / scale,
    strokeStyle: readColor('--color-bg'),
    fillStyle: readColor(selectLinkColorVariable(neighbour.isClosed)),
  });
  const title = cutLabel(neighbour.title, shownCount);
  context.strokeText(title, label.x, label.y);
  context.fillText(title, label.x, label.y);
  const roleLine = cutRoleLine(neighbour.role, neighbour.dateLine, shownCount);
  const roleY = label.y + fontSize * ROLE_LINE_FACTOR;
  Object.assign(context, {
    font: `400 ${String(ROLE_FONT_SIZE / scale)}px ${FONT_FAMILY}`,
    fillStyle: readColor('--color-ink-muted'),
  });
  context.strokeText(roleLine, label.x, roleY);
  context.fillText(roleLine, label.x, roleY);
}

export function useAroundCanvas(
  drawingRef: RefObject<AroundDrawing>,
  zoneRef: RefObject<ClearZone>,
): AroundCanvas {
  const [instance, setInstance] = useState<GraphInstance | null>(null);
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0 });
  const attachGraph = useCallback(
    (container: HTMLDivElement) => {
      const probe = document.createElement('span');
      probe.hidden = true;
      container.after(probe);
      const readColor = buildColorReader(probe);
      const lookOfLink = (link: DrawnLink) =>
        selectLinkLook(
          readLinkEnds(link),
          drawingRef.current.centreId,
          drawingRef.current.layout.shownIds,
        );
      const created = new ForceGraph<DrawnNode, DrawnLink>(container)
        .width(container.clientWidth)
        .height(container.clientHeight)
        .backgroundColor('rgba(0,0,0,0)')
        .nodeId('id')
        .nodeLabel(() => '')
        .nodeRelSize(NODE_SIZE)
        .warmupTicks(WARMUP_TICKS)
        .cooldownTicks(COOLDOWN_TICKS)
        .linkColor((link) => {
          const look = lookOfLink(link);
          return fadeColor(readColor(look.colorVariable), look.opacity);
        })
        .linkWidth((link) => lookOfLink(link).width)
        .linkLineDash((link) => lookOfLink(link).dash?.slice() ?? null)
        .nodePointerAreaPaint((node, paintColor, context) => {
          context.beginPath();
          context.arc(node.x ?? 0, node.y ?? 0, TOUCH_TARGET_RADIUS, 0, FULL_CIRCLE);
          Object.assign(context, { fillStyle: paintColor });
          context.fill();
        })
        .nodeCanvasObjectMode(() => 'replace')
        .nodeCanvasObject((node, context, scale) => {
          paintNode(node, context, scale, drawingRef.current, readColor);
        });
      arrangeAroundCentre(created, () => zoneRef.current);
      setInstance(() => created);
      const observer = new ResizeObserver(() => {
        created.width(container.clientWidth).height(container.clientHeight);
        setSize({ width: container.clientWidth, height: container.clientHeight });
      });
      observer.observe(container);
      return () => {
        observer.disconnect();
        probe.remove();
        created._destructor();
        setInstance(null);
      };
    },
    [drawingRef, zoneRef],
  );
  return { attachGraph, instance, size };
}
