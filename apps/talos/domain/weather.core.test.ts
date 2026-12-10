import { describe, expect, it } from 'vitest';
import { readWeather } from './weather.core';

// @FollowsBlueprint test-pure-unit
describe('readWeather', () => {
  it('reads the three French words of the state', () => {
    expect(readWeather('vert')).toBe('green');
    expect(readWeather('orange')).toBe('orange');
    expect(readWeather('rouge')).toBe('red');
  });

  it('reads anything else as no weather', () => {
    expect(readWeather('green')).toBeNull();
    expect(readWeather('Vert')).toBeNull();
    expect(readWeather('')).toBeNull();
    expect(readWeather(null)).toBeNull();
    expect(readWeather(3)).toBeNull();
  });
});
