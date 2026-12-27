// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeFakeGl, makeSeaCanvas } from './sea-gl.test-utils';
import { bakeSeaNoise, NOISE_TEXELS } from './sea-noise.utils';
import { openSeaPainter } from './sea-painter.adapter';
import { SEA_FRAGMENT_SHADER, SEA_VERTEX_SHADER } from './sea-shader.utils';

const VIEW = { left: 180, top: 300, pixelsPerUnit: 140, openedPixelsPerUnit: 70 };
const MAP = {
  left: -3,
  top: -2,
  width: 6,
  height: 4,
  columns: 2,
  rows: 1,
  values: Float32Array.of(1, 2),
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function listTextureCalls(texture: string, unit: string, wrap: string) {
  return [
    ['activeTexture', unit],
    ['createTexture'],
    ['bindTexture', 'TEXTURE_2D', texture],
    ['texParameteri', 'TEXTURE_2D', 'TEXTURE_MIN_FILTER', 'LINEAR'],
    ['texParameteri', 'TEXTURE_2D', 'TEXTURE_MAG_FILTER', 'LINEAR'],
    ['texParameteri', 'TEXTURE_2D', 'TEXTURE_WRAP_S', wrap],
    ['texParameteri', 'TEXTURE_2D', 'TEXTURE_WRAP_T', wrap],
  ];
}

// @FollowsBlueprint test-node-adapter
describe('openSeaPainter', () => {
  it('asks for a small WebGL2 context, and hands it one triangle, the noise and room for the shore', () => {
    const { calls, context } = makeFakeGl();
    const canvas = makeSeaCanvas(context);
    const getContext = vi.spyOn(canvas, 'getContext');
    openSeaPainter(canvas);
    expect(getContext).toHaveBeenCalledExactlyOnceWith('webgl2', {
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    });
    const setUp = calls.filter(([name]) => name !== 'getUniformLocation');
    expect(setUp).toEqual([
      ['createProgram'],
      ['createShader', 'VERTEX_SHADER'],
      ['shaderSource', 'createShader 1', SEA_VERTEX_SHADER],
      ['compileShader', 'createShader 1'],
      ['attachShader', 'createProgram 1', 'createShader 1'],
      ['createShader', 'FRAGMENT_SHADER'],
      ['shaderSource', 'createShader 2', SEA_FRAGMENT_SHADER],
      ['compileShader', 'createShader 2'],
      ['attachShader', 'createProgram 1', 'createShader 2'],
      ['linkProgram', 'createProgram 1'],
      ['getProgramParameter', 'createProgram 1', 'LINK_STATUS'],
      ['useProgram', 'createProgram 1'],
      ['createBuffer'],
      ['bindBuffer', 'ARRAY_BUFFER', 'createBuffer 1'],
      ['bufferData', 'ARRAY_BUFFER', Float32Array.of(-1, -1, 3, -1, -1, 3), 'STATIC_DRAW'],
      ['getAttribLocation', 'createProgram 1', 'corner'],
      ['enableVertexAttribArray', 7],
      ['vertexAttribPointer', 7, 2, 'FLOAT', false, 0, 0],
      ['uniform1i', 'the shore', 0],
      ['uniform1i', 'the noises', 1],
      ...listTextureCalls('createTexture 1', 'TEXTURE01', 'REPEAT'),
      [
        'texImage2D',
        'TEXTURE_2D',
        0,
        'RGBA16F',
        NOISE_TEXELS,
        NOISE_TEXELS,
        0,
        'RGBA',
        'FLOAT',
        bakeSeaNoise(),
      ],
      ...listTextureCalls('createTexture 2', 'TEXTURE00', 'CLAMP_TO_EDGE'),
    ]);
  });

  it('hands over the map of the shore with the ground it covers', () => {
    const { calls, context } = makeFakeGl();
    const painter = openSeaPainter(makeSeaCanvas(context));
    calls.length = 0;
    painter?.loadShore(MAP);
    expect(calls).toEqual([
      ['texImage2D', 'TEXTURE_2D', 0, 'R16F', 2, 1, 0, 'RED', 'FLOAT', MAP.values],
      ['uniform4f', 'the shoreBox', -3, -2, 6, 4],
    ]);
  });

  it.each([
    [1, 1, 375, 811],
    [3, 1.5, 563, 1217],
  ])(
    'paints the whole screen at %i pixels a point with %f of them at most',
    (devicePixelRatio, density, width, height) => {
      vi.stubGlobal('devicePixelRatio', devicePixelRatio);
      const { calls, context } = makeFakeGl();
      const canvas = makeSeaCanvas(context);
      const painter = openSeaPainter(canvas);
      calls.length = 0;
      painter?.paint(VIEW, 0.25);
      expect([canvas.width, canvas.height]).toEqual([width, height]);
      expect(calls).toEqual([
        ['viewport', 0, 0, width, height],
        ['uniform2f', 'the origin', 180, 300],
        ['uniform1f', 'the screenHeight', height / density],
        ['uniform1f', 'the density', density],
        ['uniform1f', 'the zoom', 2],
        ['uniform1f', 'the opened', 70],
        ['uniform1f', 'the time', 0.25],
        ['drawArrays', 'TRIANGLES', 0, 3],
      ]);
    },
  );

  it('sizes the canvas again only when the screen changed, because a new size wipes it', () => {
    const canvas = makeSeaCanvas(makeFakeGl().context);
    const painter = openSeaPainter(canvas);
    painter?.paint(VIEW, 0);
    const widths = vi.spyOn(canvas, 'width', 'set');
    const heights = vi.spyOn(canvas, 'height', 'set');
    painter?.paint(VIEW, 0);
    expect(widths).not.toHaveBeenCalled();
    expect(heights).not.toHaveBeenCalled();
  });

  it('answers nothing without WebGL2, without a shader, or with a program that does not link', () => {
    expect(openSeaPainter(makeSeaCanvas(null))).toBeNull();
    expect(openSeaPainter(makeSeaCanvas(makeFakeGl({ createShader: null }).context))).toBeNull();
    expect(
      openSeaPainter(makeSeaCanvas(makeFakeGl({ getProgramParameter: false }).context)),
    ).toBeNull();
  });
});
