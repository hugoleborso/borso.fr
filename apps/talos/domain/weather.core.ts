export type Weather = 'green' | 'orange' | 'red';

const WEATHER_BY_STATE_WORD: ReadonlyMap<unknown, Weather> = new Map([
  ['vert', 'green'],
  ['orange', 'orange'],
  ['rouge', 'red'],
]);

// @FollowsBlueprint core-parse-untrusted
export function readWeather(raw: unknown): Weather | null {
  return WEATHER_BY_STATE_WORD.get(raw) ?? null;
}
