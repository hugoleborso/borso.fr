/** @Feature sessions */

import type { StageObject } from '@domain/stage-plot.core';
import {
  Box3,
  Box3Helper,
  CurvePath,
  Group,
  LineCurve3,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  ObjectLoader,
  QuadraticBezierCurve3,
  type Raycaster,
  TubeGeometry,
  Vector3,
} from 'three';
import stageCables from '../assets/stage-cables.json';
import stageObjects from '../assets/stage-objects.json';
import { listCableSegments } from './stage-cable-path.core';
import {
  readStageObjectHint,
  type StageAim,
  type StageBox,
  type StagePoint,
  selectSight,
} from './stage-geometry.core';
import {
  areAllOpaque,
  findStageObjectAround,
  isLayerShown,
  isNodeShown,
  isObjectDrawn,
  isOverheadShown,
  listHaloedObjects,
  OVERHEAD_NAMES,
  pairStageObjects,
  type StageScenery,
  selectCableLook,
} from './stage-interaction.core';
import { type CableKind, STAGE_CABLES } from './stage-wiring.core';

const CABLE_COLORS: Readonly<Record<CableKind, string>> = {
  xlr: 'rgb(31, 107, 255)',
  jack: 'rgb(255, 106, 0)',
  power: 'rgb(47, 191, 95)',
};
const CABLE_ROUGHNESS = 0.5;
const CABLE_TUBE = { radius: 0.0085, stepsPerPoint: 26, sides: 7 } as const;
const CABLE_TOUCH_TUBE = { radius: 0.035, stepsPerPoint: 10, sides: 5 } as const;
const CABLE_LABEL_SHARE = 0.35;
const HALO_COLOR = 'rgb(255, 95, 168)';
const HALO_MARGIN = 0.02;
const CABLES_LAYER = 'cables';

export interface StageModel {
  readonly root: Object3D;
  readonly show: (scenery: StageScenery) => void;
  readonly hideOverheadFrom: (eyeHeight: number) => void;
  readonly pick: (raycaster: Raycaster) => StageObject | null;
  readonly findAnchor: (name: string) => Vector3 | undefined;
  readonly findAim: (name: string) => StageAim | null;
  readonly listBoxes: (names: readonly StageObject[]) => readonly StageBox[];
}

interface StageCableModel {
  readonly group: Group;
  readonly material: MeshStandardMaterial;
  readonly anchor: Vector3;
}

function toVector(point: StagePoint): Vector3 {
  return new Vector3(point.x, point.y, point.z);
}

function buildCablePath(points: readonly StagePoint[]): CurvePath<Vector3> {
  const path = new CurvePath<Vector3>();
  for (const segment of listCableSegments(points)) {
    const from = toVector(segment.from);
    const towards = toVector(segment.to);
    path.add(
      segment.corner === null
        ? new LineCurve3(from, towards)
        : new QuadraticBezierCurve3(from, toVector(segment.corner), towards),
    );
  }
  return path;
}

function buildCableModel(
  name: StageObject,
  kind: CableKind,
  points: readonly StagePoint[],
): StageCableModel {
  const path = buildCablePath(points);
  const color = CABLE_COLORS[kind];
  const material = new MeshStandardMaterial({
    color,
    emissive: color,
    roughness: CABLE_ROUGHNESS,
    transparent: true,
  });
  const buildTube = (tube: typeof CABLE_TUBE | typeof CABLE_TOUCH_TUBE): TubeGeometry =>
    new TubeGeometry(path, points.length * tube.stepsPerPoint, tube.radius, tube.sides);
  const wire = new Mesh(buildTube(CABLE_TUBE), material);
  wire.castShadow = true;
  const touchArea = new Mesh(
    buildTube(CABLE_TOUCH_TUBE),
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  const group = new Group();
  group.name = name;
  group.add(wire, touchArea);
  return { group, material, anchor: path.getPointAt(CABLE_LABEL_SHARE) };
}

function isOpaqueMesh(node: Object3D): boolean {
  if (!(node instanceof Mesh)) return false;
  const materials: readonly Material[] = [node.material].flat();
  return areAllOpaque(materials);
}

function castOpaqueShadows(root: Object3D): void {
  root.traverse((sceneNode) => {
    const isOpaque = isOpaqueMesh(sceneNode);
    sceneNode.castShadow ||= isOpaque;
    sceneNode.receiveShadow = isOpaque;
  });
}

function findAnchorOf(object: Object3D): Vector3 {
  const { anchor } = readStageObjectHint(object.userData);
  if (anchor !== null) return toVector(anchor);
  const box = new Box3().setFromObject(object);
  return box.getCenter(new Vector3()).setY(box.max.y);
}

function buildCables(): ReadonlyMap<string, StageCableModel> {
  return new Map(
    STAGE_CABLES.map(({ object, kind }) => [
      object,
      buildCableModel(object, kind, stageCables[object]),
    ]),
  );
}

// @FollowsBlueprint adapter-external-service
export function buildStageModel(requestRender: () => void): StageModel {
  const root: Object3D = new ObjectLoader().parse(stageObjects, requestRender);
  castOpaqueShadows(root);
  const cables = buildCables();
  const cableGroup = new Group();
  cableGroup.name = CABLES_LAYER;
  cableGroup.add(...[...cables.values()].map((cable) => cable.group));
  root.add(cableGroup);
  root.updateMatrixWorld();

  const stageNodes = pairStageObjects([...root.children, ...cableGroup.children]);
  const objects = new Map<string, Object3D>(stageNodes);
  const anchors = new Map(
    [...objects].map(([name, object]) => [name, cables.get(name)?.anchor ?? findAnchorOf(object)]),
  );
  const overhead = OVERHEAD_NAMES.flatMap((name) => root.getObjectsByProperty('name', name));
  const halos = new Map(
    [...objects].map(([name, object]) => {
      const box = new Box3().setFromObject(object).expandByScalar(HALO_MARGIN);
      const halo = new Box3Helper(box, HALO_COLOR);
      halo.visible = false;
      return [name, halo];
    }),
  );
  root.add(...halos.values());

  return {
    root,
    show: (scenery) => {
      for (const [name, cable] of cables) {
        cable.material.setValues(selectCableLook(name, scenery.litObjects));
      }
      for (const layer of root.children) layer.visible = isLayerShown(layer.name, scenery);
      for (const [name, object] of stageNodes) object.visible = isObjectDrawn(name, scenery);
      const haloed = new Set<string>(listHaloedObjects(scenery));
      for (const [name, halo] of halos) halo.visible = haloed.has(name);
    },
    hideOverheadFrom: (eyeHeight) => {
      for (const node of overhead) {
        const isMarked = halos.get(node.name)?.visible === true;
        node.visible = isOverheadShown(eyeHeight, isMarked);
      }
    },
    pick: (raycaster) => {
      const pickable = [...objects.values()].filter(isNodeShown);
      const [nearest] = raycaster.intersectObjects(pickable);
      return nearest === undefined ? null : findStageObjectAround(nearest.object);
    },
    findAnchor: (name) => anchors.get(name),
    findAim: (name) => {
      const object = objects.get(name);
      if (object === undefined) return null;
      const box = new Box3().setFromObject(object);
      const bounds = {
        centre: box.getCenter(new Vector3()),
        size: box.getSize(new Vector3()).length(),
      };
      const isCable = cables.has(name);
      const hint = readStageObjectHint(object.userData);
      return (aspect) => selectSight(bounds, hint, aspect, isCable);
    },
    listBoxes: (names) =>
      stageNodes
        .filter(([name]) => names.includes(name))
        .map(([, object]) => new Box3().setFromObject(object)),
  };
}
