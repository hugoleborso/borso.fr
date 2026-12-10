import type { Weather } from '@domain/weather.core';
import type { ParseKeys } from 'i18next';

const WEATHER_WORDS_KEY: Readonly<Record<Weather, ParseKeys>> = {
  green: 'today.focus.weather.green',
  orange: 'today.focus.weather.orange',
  red: 'today.focus.weather.red',
};

const WEATHER_FILL_CLASS: Readonly<Record<Weather, string>> = {
  green: 'bg-weather-green',
  orange: 'bg-weather-orange',
  red: 'bg-weather-red',
};

const NEUTRAL_FILL_CLASS = 'bg-line-strong';

// @FollowsBlueprint core-decision
export function selectWeatherWordsKey(weather: Weather | null): ParseKeys | null {
  return weather === null ? null : WEATHER_WORDS_KEY[weather];
}

export function selectWeatherFillClass(weather: Weather | null): string {
  return weather === null ? NEUTRAL_FILL_CLASS : WEATHER_FILL_CLASS[weather];
}
