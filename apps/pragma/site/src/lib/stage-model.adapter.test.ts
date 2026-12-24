// @vitest-environment jsdom
import { STAGE_OBJECTS } from '@domain/stage-plot.core';
import {
  Box3Helper,
  CurvePath,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  QuadraticBezierCurve3,
  Raycaster,
  TubeGeometry,
  Vector3,
} from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  selectViewSight,
  STAGE_FIELD_OF_VIEW,
  type StageBox,
  type StageSight,
  type StageViewKey,
  VIEW_SUBJECTS,
} from './stage-geometry.core';
import type { StageScenery } from './stage-interaction.core';
import { buildStageModel, type StageModel } from './stage-model.adapter';

const SCENERY: StageScenery = {
  selected: null,
  litObjects: null,
  listedObjects: STAGE_OBJECTS,
  areCablesShown: true,
  areMusiciansShown: true,
  isBriefVisit: false,
};

function aimAt(model: StageModel, name: string): Raycaster {
  const anchor = model.findAnchor(name) ?? new Vector3();
  const eye = anchor.clone().add(new Vector3(0, 5, 0));
  return new Raycaster(eye, anchor.clone().sub(eye).normalize());
}

function readMeshes(root: Object3D | undefined): Mesh[] {
  const meshes: Mesh[] = [];
  root?.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node);
  });
  return meshes;
}

function readHalos(model: StageModel): Box3Helper[] {
  return model.root.children
    .filter((child) => child instanceof Box3Helper)
    .filter((halo) => halo.visible);
}

function isWholeInFrame(box: StageBox, { eye, target }: StageSight, aspect: number): boolean {
  const camera = new PerspectiveCamera(STAGE_FIELD_OF_VIEW, aspect);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  return [box.min, box.max].every((side) =>
    [box.min, box.max].every((level) =>
      [box.min, box.max].every((depth) => {
        const corner = new Vector3(side.x, level.y, depth.z).project(camera);
        return Math.max(Math.abs(corner.x), Math.abs(corner.y)) < 1;
      }),
    ),
  );
}

function listCornersOf({ min, max }: StageBox): Vector3[] {
  return [min, max].flatMap((side) =>
    [min, max].flatMap((level) => [min, max].map(({ z }) => new Vector3(side.x, level.y, z))),
  );
}

function listNamesInFront(model: StageModel, box: StageBox, sight: StageSight): string[] {
  const eye = new Vector3(sight.eye.x, sight.eye.y, sight.eye.z);
  const obstacles = model.root.children.filter(
    ({ name }) => name !== 'guitar' && name !== 'guitar-stand',
  );
  return listCornersOf(box).flatMap((corner) => {
    const reach = corner.clone().sub(eye);
    const raycaster = new Raycaster(eye, reach.clone().normalize(), 0, reach.length());
    return obstacles
      .filter((node) => raycaster.intersectObjects(readMeshes(node), false).length > 0)
      .map((node) => node.name);
  });
}

describe('buildStageModel', () => {
  let model: StageModel;
  beforeEach(() => {
    model = buildStageModel(vi.fn());
  });

  it.each(['guitar', 'drums', 'piano', 'bass', 'console'] as const)(
    'keeps the subject of the view named %s whole at any shape of the frame',
    (view: StageViewKey) => {
      const subject = model.listBoxes(VIEW_SUBJECTS[view]);
      expect(subject).toHaveLength(VIEW_SUBJECTS[view].length);
      expect(subject.length).toBeGreaterThan(0);
      for (const aspect of [0.4, 0.56, 1, 1.55, 2.4]) {
        const sight = selectViewSight(view, aspect, subject);
        expect(subject.every((box) => isWholeInFrame(box, sight, aspect))).toBe(true);
      }
    },
  );

  it.each([
    ['360 x 740', 360 / 740],
    ['375 x 812', 375 / 812],
    ['390 x 844', 390 / 844],
    ['430 x 932', 430 / 932],
    ['the narrowest frame', 0.4],
    ['a wide screen', 2.2],
  ])('lets nothing stand between the eye and the guitar at %s', (_size, aspect) => {
    const sight = selectViewSight('guitar', aspect, model.listBoxes(VIEW_SUBJECTS.guitar));
    const [guitar] = model.listBoxes(['guitar']);
    if (guitar === undefined) throw new Error('no guitar on the stage');
    expect(listNamesInFront(model, guitar, sight)).toEqual([]);
  });

  it('finds where to hang a name, on an object and on a cable', () => {
    expect(model.findAnchor('console')).toBeInstanceOf(Vector3);
    expect(model.findAnchor('cable-3')).toBeInstanceOf(Vector3);
    expect(model.findAnchor('nothing')).toBeUndefined();
  });

  it('finds where to stand to look at an object and at a cable', () => {
    const object = model.findAim('console')?.(1);
    const cable = model.findAim('cable-3')?.(1);
    expect(model.findAim('nothing')).toBeNull();
    expect(object?.target.x).toBeGreaterThan(2);
    expect(cable?.eye.y).toBeGreaterThanOrEqual(4);
  });

  it('picks the cable under the pointer, and nothing once the cables are hidden', () => {
    model.show(SCENERY);
    model.hideOverheadFrom(9);
    const raycaster = aimAt(model, 'cable-m1');
    expect(model.pick(raycaster)).toMatch(/^cable-/);
    model.show({ ...SCENERY, areCablesShown: false });
    expect(model.pick(raycaster) ?? 'nothing').not.toMatch(/^cable-/);
  });

  it('picks nothing in the empty room', () => {
    const upwards = new Raycaster(new Vector3(0, 20, 0), new Vector3(0, 1, 0));
    expect(model.pick(upwards)).toBeNull();
  });

  it('lights the cables asked for and dims the others', () => {
    model.show({ ...SCENERY, selected: 'lead-voice-mic', litObjects: ['cable-3'] });
    const readOpacity = (name: string): unknown => {
      const wire = model.root.getObjectByName(name)?.children[0];
      return wire !== undefined && 'material' in wire ? wire.material : null;
    };
    expect(readOpacity('cable-3')).toMatchObject({ opacity: 1 });
    expect(readOpacity('cable-1')).toMatchObject({ opacity: 0.12 });
  });

  it("hides a band object no gear item stands for, and keeps the venue's", () => {
    model.show({ ...SCENERY, listedObjects: ['console'] });
    model.hideOverheadFrom(1);
    expect(model.root.getObjectByName('guitar-music-stand')?.visible).toBe(false);
    expect(model.root.getObjectByName('cable-3')?.visible).toBe(false);
    expect(model.root.getObjectByName('console')?.visible).toBe(true);
    expect(model.root.getObjectByName('left-wall-socket')?.visible).toBe(true);
    expect(model.root.getObjectByName('stage-lights')?.visible).toBe(true);
    expect(model.pick(aimAt(model, 'guitar-music-stand'))).not.toBe('guitar-music-stand');
  });

  it('hides the musicians on their own', () => {
    model.show({ ...SCENERY, areMusiciansShown: false });
    expect(model.root.getObjectByName('musicians')?.visible).toBe(false);
    expect(model.root.getObjectByName('console')?.visible).toBe(true);
  });

  it('clears the beam for an eye above it', () => {
    model.hideOverheadFrom(9);
    expect(model.root.getObjectByName('stage-lights')?.visible).toBe(false);
    model.hideOverheadFrom(1);
    expect(model.root.getObjectByName('stage-lights')?.visible).toBe(true);
  });

  it('keeps the rest of the room standing under an eye above the beam', () => {
    model.hideOverheadFrom(9);
    expect(model.root.getObjectByName('console')?.visible).toBe(true);
  });

  it('hangs a name where the scene file says', () => {
    expect(model.findAnchor('toms')?.toArray()).toEqual([-0.95, 0.65, -0.86]);
    expect(model.findAnchor('musicians')).toBeUndefined();
  });

  it('frames the selected object, and nothing at first', () => {
    expect(readHalos(model)).toEqual([]);
    model.show({ ...SCENERY, selected: 'console' });
    const [halo, ...others] = readHalos(model);
    expect(others).toEqual([]);
    expect(halo).toMatchObject({ material: { color: { r: 1 } } });
    const anchor = model.findAnchor('console') ?? new Vector3(0, 99, 0);
    expect(halo?.box.containsPoint(anchor)).toBe(true);
    model.show({ ...SCENERY, selected: 'cable-3' });
    expect(readHalos(model)).toEqual([]);
  });

  it('frames each object a holder brings', () => {
    model.show({ ...SCENERY, litObjects: ['console', 'cable-3', 'keyboard'] });
    expect(readHalos(model)).toHaveLength(2);
  });

  it('keeps the lights drawn from above while they are selected', () => {
    model.show({ ...SCENERY, selected: 'stage-lights' });
    model.hideOverheadFrom(9);
    expect(model.root.getObjectByName('stage-lights')?.visible).toBe(true);
    expect(model.root.getObjectByName('beam')?.visible).toBe(false);
  });

  it('casts shadows from what is opaque only', () => {
    const [box] = readMeshes(model.root.getObjectByName('console'));
    const [ghost] = readMeshes(model.root.getObjectByName('musicians'));
    expect(box).toMatchObject({ castShadow: true, receiveShadow: true });
    expect(ghost).toMatchObject({ castShadow: false, receiveShadow: false });
    expect(model.root.getObjectByName('console')?.receiveShadow).toBe(false);
  });

  it.each([
    ['cable-3', '1f6bff'],
    ['cable-a1', 'ff6a00'],
    ['cable-right-power', '2fbf5f'],
  ])('draws %s in the color of its kind, with a wider area to touch', (name, color) => {
    const [wire, touchArea] = readMeshes(model.root.getObjectByName(name));
    expect(wire?.castShadow).toBe(true);
    const material = wire?.material;
    if (!(material instanceof MeshStandardMaterial)) throw new TypeError('not a wire');
    expect(material.color.getHexString()).toBe(color);
    expect(material.transparent).toBe(true);
    const touchMaterial = touchArea?.material;
    if (!(touchMaterial instanceof MeshBasicMaterial)) throw new TypeError('not a touch area');
    expect(touchMaterial).toMatchObject({ transparent: true, opacity: 0, depthWrite: false });
  });

  it('rounds the corners of a cable', () => {
    const [wire] = readMeshes(model.root.getObjectByName('cable-3'));
    if (!(wire?.geometry instanceof TubeGeometry)) throw new TypeError('not a tube');
    const { path } = wire.geometry.parameters;
    if (!(path instanceof CurvePath)) throw new TypeError('not a path');
    expect(path.curves.some((curve) => curve instanceof QuadraticBezierCurve3)).toBe(true);
  });
});
