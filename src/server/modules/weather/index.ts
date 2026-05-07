// ─── Weather Service ───
// Fetches current weather + forecast from OpenWeatherMap or compatible API.
// Caches results to reduce API calls.

import type { IWeatherService } from '../../../shared/types/modules.js';
import type { WeatherReport, Forecast } from '../../../shared/types/models.js';
import { getConfig } from '../../core/config.js';
import { createLogger } from '../../../shared/utils/index.js';
import { WEATHER } from '../../../shared/constants/index.js';

const log = createLogger('weather');

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

export function createWeatherService(): IWeatherService {
  const cfg = getConfig();
  let location = cfg.weather.location;
  let currentCache: CacheEntry<WeatherReport> | null = null;
  let forecastCache: CacheEntry<Forecast> | null = null;

  const service: IWeatherService = {
    name: 'WeatherService',

    async init() {
      if (!cfg.weather.apiKey) {
        log.warn('No WEATHER_API_KEY set — weather reports will be unavailable');
      }
      log.info(`Initialized (location: ${location})`);
    },

    async shutdown() {
      log.info('Shutdown');
    },

    async healthCheck() {
      return { status: 'ok', latencyMs: 0 };
    },

    async getCurrentWeather(overrideLocation?: string): Promise<WeatherReport> {
      const loc = overrideLocation ?? location;

      // Check cache
      if (currentCache && currentCache.expiresAt > Date.now()) {
        return currentCache.data;
      }

      if (!cfg.weather.apiKey) {
        return getMockWeather(loc);
      }

      const data = await fetchWeatherData(loc, cfg.weather.apiKey);
      currentCache = {
        data,
        expiresAt: Date.now() + WEATHER.CACHE_TTL_MS,
      };
      return data;
    },

    async getForecast(overrideLocation?: string, days = WEATHER.FORECAST_DAYS): Promise<Forecast> {
      const loc = overrideLocation ?? location;

      if (forecastCache && forecastCache.expiresAt > Date.now()) {
        return forecastCache.data;
      }

      if (!cfg.weather.apiKey) {
        return { location: loc, entries: [], updatedAt: Date.now() };
      }

      const data = await fetchForecastData(loc, cfg.weather.apiKey, days);
      forecastCache = {
        data,
        expiresAt: Date.now() + WEATHER.CACHE_TTL_MS,
      };
      return data;
    },

    async updateLocation(newLocation: string): Promise<void> {
      location = newLocation;
      currentCache = null;
      forecastCache = null;
      log.info(`Location updated: ${newLocation}`);
    },
  };

  return service;
}

function getMockWeather(loc: string): WeatherReport {
  return {
    location: loc,
    temperature: 22,
    feelsLike: 21,
    condition: 'Partly Cloudy',
    conditionCode: 'partly_cloudy',
    humidity: 55,
    windSpeed: 3.5,
    windDirection: 'NW',
    sunrise: Date.now(),
    sunset: Date.now() + 43200000,
    updatedAt: Date.now(),
  };
}

async function fetchWeatherData(loc: string, apiKey: string): Promise<WeatherReport> {
  // OpenWeatherMap API call stub
  const [city] = loc.split(',');
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`);
  const data = await res.json() as Record<string, unknown>;

  return {
    location: loc,
    temperature: (data.main as Record<string, number>).temp,
    feelsLike: (data.main as Record<string, number>).feels_like,
    condition: ((data.weather as Array<Record<string, unknown>>)[0]).description as string,
    conditionCode: ((data.weather as Array<Record<string, unknown>>)[0]).icon as string,
    humidity: (data.main as Record<string, number>).humidity,
    windSpeed: (data.wind as Record<string, number>).speed,
    windDirection: windDegToDirection((data.wind as Record<string, number>).deg),
    sunrise: (data.sys as Record<string, number>).sunrise * 1000,
    sunset: (data.sys as Record<string, number>).sunset * 1000,
    updatedAt: Date.now(),
  };
}

async function fetchForecastData(loc: string, apiKey: string, days: number): Promise<Forecast> {
  // Forecast API stub
  return { location: loc, entries: [], updatedAt: Date.now() };
}

function windDegToDirection(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}
