import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import { NOISE_PIXELS_PER_TEXEL, NOISE_TEXELS } from './sea-noise.utils';

const GLSL_DECIMALS = 5;
const NOISE_PERIOD_PIXELS = NOISE_TEXELS * NOISE_PIXELS_PER_TEXEL;

export const SEA_VERTEX_SHADER = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;

// @FollowsBlueprint utils-pure-module
export const SEA_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D shore, noises;
uniform vec4 shoreBox;
uniform vec2 origin;
uniform float screenHeight, density, zoom, opened, time;
out vec4 painted;

const float TAU = 6.2831853;
const float SEEN_DEPTH = ${SEEN_DEPTH.toFixed(GLSL_DECIMALS)};
const float NOISE_PERIOD = ${NOISE_PERIOD_PIXELS.toFixed(1)};

struct Water { float height, distance, foam; };

float crest(float x, float peak) {
  x = fract(x);
  return x < peak ? smoothstep(0., peak, x) : 1. - smoothstep(peak, 1., x);
}

float measureShore(vec2 ground) {
  vec2 inside = clamp(ground, shoreBox.xy, shoreBox.xy + shoreBox.zw);
  return (texture(shore, (inside - shoreBox.xy) / shoreBox.zw).r + length(ground - inside)) * opened;
}

Water readWater(vec2 spot) {
  vec2 ground = vec2(spot.x, spot.y / SEEN_DEPTH);
  float distance = measureShore(ground / opened);
  vec4 noise = texture(noises, spot / NOISE_PERIOD) - .5;
  float size = opened / 70.;
  float foamEdge = 15.5 * size;

  float bent = distance + noise.r * 13. + noise.a * 3.;
  float inshore = (1. - smoothstep(45., 120., distance))
    * smoothstep(foamEdge + 7., foamEdge + 20., distance) * smoothstep(-.14, .12, noise.b);
  float offshore = smoothstep(50., 130., distance) * smoothstep(-.14, .22, noise.g) * .75;
  float drift = (ground.x * .34 + ground.y * .94) / 30. + noise.r * 1.5 + noise.g * 1.6;
  float swell = crest(bent / 30. + time, .3) * inshore * 2.1 + crest(drift - time, .32) * offshore * 1.4;

  float beat = time + noise.g;
  float edge = foamEdge + size * (noise.a * 4.5 + noise.r * 4. + 1.7 * sin(TAU * beat));
  float surf = 1. - smoothstep(edge - 1., edge + .6, distance);
  float backwash = edge + size * (9. + noise.b * 6. + 1.6 * sin(TAU * (beat - .2)));
  float line = (1. - smoothstep(.7, 2., abs(distance - backwash)))
    * smoothstep(-.1, .02, (noise.a + noise.b) * .5) * smoothstep(.5, .62, size);
  return Water(swell + surf * 1.7 + line * 1.2, distance + noise.r * 14., clamp(surf + line * .9, 0., 1.));
}

vec3 tint(float distance) {
  vec3 colour = mix(vec3(.498, .863, .804), vec3(.322, .765, .733), clamp(distance / 12., 0., 1.));
  colour = mix(colour, vec3(.169, .639, .659), clamp((distance - 12.) / 18., 0., 1.));
  colour = mix(colour, vec3(.078, .545, .592), clamp((distance - 30.) / 32., 0., 1.));
  colour = mix(colour, vec3(.059, .498, .549), clamp((distance - 62.) / 58., 0., 1.));
  return mix(colour, vec3(.047, .459, .514), clamp((distance - 120.) / 140., 0., 1.));
}

void main() {
  vec2 onScreen = vec2(gl_FragCoord.x / density, screenHeight - gl_FragCoord.y / density);
  vec2 spot = (onScreen - origin) / zoom;
  Water water = readWater(spot);
  float across = readWater(spot + vec2(1., 0.)).height - water.height;
  float down = readWater(spot + vec2(0., 1.)).height - water.height;
  vec3 slope = normalize(vec3(-across, -down, .8));
  vec3 light = normalize(vec3(-.45, -.55, .7));
  vec3 halfway = normalize(light + vec3(0., 0., 1.));
  float shade = dot(slope, light) - light.z;
  float glint = pow(max(dot(slope, halfway), 0.), 60.) - pow(halfway.z, 60.);
  vec3 sea = tint(max(water.distance, 0.)) * (1. + clamp(shade, -.13, .4)) + clamp(glint, 0., 1.) * .27;
  vec3 foam = vec3(.953, 1., .984) * (1. + clamp(shade, -.5, .3) * .55);
  painted = vec4(mix(sea, foam, water.foam), 1.);
}`;
