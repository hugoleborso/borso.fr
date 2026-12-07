import { describe, expect, it } from 'vitest';
import { selectWeatherFillClass, selectWeatherWordsKey } from './weather-words.core';

// @FollowsBlueprint test-pure-unit
describe('selectWeatherWordsKey', () => {
  it('names each weather in words, and none for an unknown one', () => {
    expect(selectWeatherWordsKey('green')).toBe('today.focus.weather.green');
    expect(selectWeatherWordsKey('orange')).toBe('today.focus.weather.orange');
    expect(selectWeatherWordsKey('red')).toBe('today.focus.weather.red');
    expect(selectWeatherWordsKey(null)).toBeNull();
  });
});

describe('selectWeatherFillClass', () => {
  it('paints each weather with its token, and an unknown one neutral', () => {
    expect(selectWeatherFillClass('green')).toBe('bg-weather-green');
    expect(selectWeatherFillClass('orange')).toBe('bg-weather-orange');
    expect(selectWeatherFillClass('red')).toBe('bg-weather-red');
    expect(selectWeatherFillClass(null)).toBe('bg-line-strong');
  });
});
