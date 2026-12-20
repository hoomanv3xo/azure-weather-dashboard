/**
 * Weather data helpers: Open-Meteo for geocoding and forecasts,
 * BigDataCloud for naming the user's location. No API keys needed.
 */

export type Unit = 'celsius' | 'fahrenheit';

export interface Place {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface HourPoint {
  time: string;
  temperature: number;
}

export interface DayForecast {
  date: string;
  max: number;
  min: number;
  precipitation: number;
  precipitationChance: number | null;
  weatherCode: number;
}

export interface Forecast {
  current: {
    time: string;
    temperature: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    weatherCode: number;
  };
  hourly: HourPoint[];
  daily: DayForecast[];
  units: { temperature: string; wind: string; precipitation: string };
}

type FetchLike = typeof fetch;
const defaultFetch: FetchLike = (...args) => fetch(...args);

const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const REVERSE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

export const DEFAULT_PLACE: Place = {
  name: 'Toronto',
  admin1: 'Ontario',
  country: 'Canada',
  latitude: 43.70011,
  longitude: -79.4163,
};

const WEATHER_CODES: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Freezing fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  56: 'Freezing drizzle',
  57: 'Freezing drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Freezing rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Rain showers',
  81: 'Rain showers',
  82: 'Heavy rain showers',
  85: 'Snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with hail',
};

export function describeWeather(code: number): string {
  return WEATHER_CODES[code] ?? 'Unknown conditions';
}

export function placeLabel(place: Place): string {
  return [place.name, place.admin1, place.country]
    .filter((part, i, all) => part && all.indexOf(part) === i)
    .join(', ');
}

export function geocodeUrl(name: string): string {
  const params = new URLSearchParams({ name: name.trim(), count: '1', language: 'en', format: 'json' });
  return `${GEOCODE_URL}?${params}`;
}

export function forecastUrl(place: Place, unit: Unit): string {
  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code',
    hourly: 'temperature_2m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '7',
    temperature_unit: unit,
    wind_speed_unit: unit === 'fahrenheit' ? 'mph' : 'kmh',
    precipitation_unit: unit === 'fahrenheit' ? 'inch' : 'mm',
  });
  return `${FORECAST_URL}?${params}`;
}

/** Returns the next `count` hourly points, starting at the current hour (times are local to the place). */
export function nextHours(times: string[], temperatures: number[], currentTime: string, count = 24): HourPoint[] {
  const currentHour = currentTime.slice(0, 13); // "2026-12-19T22"
  let start = times.findIndex((t) => t.slice(0, 13) >= currentHour);
  if (start === -1) start = 0;
  return times.slice(start, start + count).map((time, i) => ({ time, temperature: temperatures[start + i] }));
}

/** "2026-12-19T15:00" -> "3 PM". Avoids Date parsing so the place's local time is kept. */
export function formatHour(isoLocal: string): string {
  const hour = Number(isoLocal.slice(11, 13));
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${suffix}`;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "2026-12-21" -> "Monday". */
export function formatDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return DAY_NAMES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

// Shape of the parts of the Open-Meteo response we use.
interface OpenMeteoForecast {
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  current_units: { temperature_2m: string; wind_speed_10m: string };
  hourly: { time: string[]; temperature_2m: number[] };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max?: (number | null)[];
  };
  daily_units: { precipitation_sum: string };
}

export function parseForecast(raw: OpenMeteoForecast): Forecast {
  const c = raw.current;
  return {
    current: {
      time: c.time,
      temperature: c.temperature_2m,
      feelsLike: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      windSpeed: c.wind_speed_10m,
      weatherCode: c.weather_code,
    },
    hourly: nextHours(raw.hourly.time, raw.hourly.temperature_2m, c.time),
    daily: raw.daily.time.map((date, i) => ({
      date,
      max: raw.daily.temperature_2m_max[i],
      min: raw.daily.temperature_2m_min[i],
      precipitation: raw.daily.precipitation_sum[i],
      precipitationChance: raw.daily.precipitation_probability_max?.[i] ?? null,
      weatherCode: raw.daily.weather_code[i],
    })),
    units: {
      temperature: raw.current_units.temperature_2m,
      wind: raw.current_units.wind_speed_10m,
      precipitation: raw.daily_units.precipitation_sum,
    },
  };
}

async function getJson<T>(url: string, fetchImpl: FetchLike, signal?: AbortSignal): Promise<T> {
  const res = await fetchImpl(url, { signal });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return (await res.json()) as T;
}

/** Finds the best match for a city name, or null if there is none. */
export async function searchCity(name: string, fetchImpl: FetchLike = defaultFetch, signal?: AbortSignal): Promise<Place | null> {
  if (!name.trim()) return null;
  const data = await getJson<{ results?: Place[] }>(geocodeUrl(name), fetchImpl, signal);
  const first = data.results?.[0];
  if (!first) return null;
  return {
    name: first.name,
    admin1: first.admin1,
    country: first.country,
    latitude: first.latitude,
    longitude: first.longitude,
  };
}

export async function fetchForecast(place: Place, unit: Unit, fetchImpl: FetchLike = defaultFetch, signal?: AbortSignal): Promise<Forecast> {
  return parseForecast(await getJson<OpenMeteoForecast>(forecastUrl(place, unit), fetchImpl, signal));
}

/** Names coordinates from the browser's geolocation. Falls back to "My location". */
export async function reverseGeocode(latitude: number, longitude: number, fetchImpl: FetchLike = defaultFetch): Promise<Place> {
  const fallback: Place = { name: 'My location', latitude, longitude };
  try {
    const params = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), localityLanguage: 'en' });
    const data = await getJson<{ city?: string; locality?: string; principalSubdivision?: string; countryName?: string }>(
      `${REVERSE_URL}?${params}`,
      fetchImpl,
    );
    const name = data.city || data.locality;
    if (!name) return fallback;
    return { name, admin1: data.principalSubdivision || undefined, country: data.countryName || undefined, latitude, longitude };
  } catch {
    return fallback;
  }
}
