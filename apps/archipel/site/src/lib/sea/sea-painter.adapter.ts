/** @DependsOnExternal browser-webgl2 */
import { isSameSize } from './canvas-size.utils';
import type { SeaMap } from './sea-map.utils';
import { bakeSeaNoise, NOISE_TEXELS } from './sea-noise.utils';
import type { SeaView } from './sea-scene.store';
import { SEA_FRAGMENT_SHADER, SEA_VERTEX_SHADER } from './sea-shader.utils';

export interface SeaPainter {
  readonly loadShore: (map: SeaMap) => void;
  readonly paint: (view: SeaView, time: number) => void;
}

const DENSEST_PIXELS_PER_POINT = 1.5;
const SHORE_UNIT = 0;
const NOISE_UNIT = 1;
const FAR_CORNER = 3;
const TRIANGLE_OVER_THE_SCREEN = Float32Array.of(-1, -1, FAR_CORNER, -1, -1, FAR_CORNER);
const CORNERS = 3;
const NUMBERS_PER_CORNER = 2;

function linkProgram(context: WebGL2RenderingContext): WebGLProgram | null {
  const program = context.createProgram();
  const sources = [
    [context.VERTEX_SHADER, SEA_VERTEX_SHADER],
    [context.FRAGMENT_SHADER, SEA_FRAGMENT_SHADER],
  ] as const;
  for (const [type, source] of sources) {
    const shader = context.createShader(type);
    if (shader === null) return null;
    context.shaderSource(shader, source);
    context.compileShader(shader);
    context.attachShader(program, shader);
  }
  context.linkProgram(program);
  return context.getProgramParameter(program, context.LINK_STATUS) === true ? program : null;
}

function holdTexture(context: WebGL2RenderingContext, unit: number, wrap: number): void {
  context.activeTexture(context.TEXTURE0 + unit);
  context.bindTexture(context.TEXTURE_2D, context.createTexture());
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR);
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR);
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, wrap);
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, wrap);
}

function fitCanvas(canvas: HTMLCanvasElement): number {
  const density = Math.min(window.devicePixelRatio, DENSEST_PIXELS_PER_POINT);
  const width = Math.round(canvas.clientWidth * density);
  const height = Math.round(canvas.clientHeight * density);
  const isFitted = isSameSize(canvas, { width, height });
  if (!isFitted) Object.assign(canvas, { width, height });
  return density;
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function openSeaPainter(canvas: HTMLCanvasElement): SeaPainter | null {
  const context = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  });
  if (context === null) return null;
  const program = linkProgram(context);
  if (program === null) return null;
  context.useProgram(program);
  context.bindBuffer(context.ARRAY_BUFFER, context.createBuffer());
  context.bufferData(context.ARRAY_BUFFER, TRIANGLE_OVER_THE_SCREEN, context.STATIC_DRAW);
  const corner = context.getAttribLocation(program, 'corner');
  context.enableVertexAttribArray(corner);
  context.vertexAttribPointer(corner, NUMBERS_PER_CORNER, context.FLOAT, false, 0, 0);

  const locate = (name: string) => context.getUniformLocation(program, name);
  const held = {
    shoreBox: locate('shoreBox'),
    origin: locate('origin'),
    screenHeight: locate('screenHeight'),
    density: locate('density'),
    zoom: locate('zoom'),
    opened: locate('opened'),
    time: locate('time'),
  };
  context.uniform1i(locate('shore'), SHORE_UNIT);
  context.uniform1i(locate('noises'), NOISE_UNIT);
  holdTexture(context, NOISE_UNIT, context.REPEAT);
  context.texImage2D(
    context.TEXTURE_2D,
    0,
    context.RGBA16F,
    NOISE_TEXELS,
    NOISE_TEXELS,
    0,
    context.RGBA,
    context.FLOAT,
    bakeSeaNoise(),
  );
  holdTexture(context, SHORE_UNIT, context.CLAMP_TO_EDGE);

  return {
    loadShore: ({ left, top, width, height, columns, rows, values }) => {
      context.texImage2D(
        context.TEXTURE_2D,
        0,
        context.R16F,
        columns,
        rows,
        0,
        context.RED,
        context.FLOAT,
        values,
      );
      context.uniform4f(held.shoreBox, left, top, width, height);
    },
    paint: (view, time) => {
      const density = fitCanvas(canvas);
      context.viewport(0, 0, canvas.width, canvas.height);
      context.uniform2f(held.origin, view.left, view.top);
      context.uniform1f(held.screenHeight, canvas.height / density);
      context.uniform1f(held.density, density);
      context.uniform1f(held.zoom, view.pixelsPerUnit / view.openedPixelsPerUnit);
      context.uniform1f(held.opened, view.openedPixelsPerUnit);
      context.uniform1f(held.time, time);
      context.drawArrays(context.TRIANGLES, 0, CORNERS);
    },
  };
}
