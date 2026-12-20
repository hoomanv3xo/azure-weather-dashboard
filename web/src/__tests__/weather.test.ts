import {
  describeWeather,
  fetchForecast,
  forecastUrl,
  formatDay,
  formatHour,
  geocodeUrl,
  nextHours,
  parseForecast,
  placeLabel,
  reverseGeocode,
  searchCity,
} from '../lib/weather';

const toronto = { name: 'Toronto', admin1: 'Ontario', country: 'Canada', latitude: 43.70011, longitude: -79.4163 };

function jsonResponse(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

/** Builds a minimal Open-Meteo response: 48 hourly points from midnight, 7 days. */
function sampleResponse(currentTime = '2026-12-19T22:15') {
  const hours = Array.from({ length: 48 }, (_, i) => {
    const day = 19 + Math.floor(i / 24);
    return `2026-12-${day}T${String(i % 24).padStart(2, '0')}:00`;
  });
  return {
    current: {
      time: currentTime,
      temperature_2m: -3.4,
      apparent_temperature: -8.9,
      relative_humidity_2m: 71,
      wind_speed_10m: 18.2,
      weather_code: 71,
    },
    current_units: { temperature_2m: '°C', wind_speed_10m: 'km/h' },
    hourly: { time: hours, temperature_2m: hours.map((_, i) => i) },
    daily: {
      time: ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'],
      weather_code: [71, 3, 0, 61, 2, 73, 1],
      temperature_2m_max: [-1, 0, 2, 4, 1, -2, -5],
      temperature_2m_min: [-6, -4, -3, 0, -2, -8, -11],
      precipitation_sum: [2.1, 0, 0, 5.4, 0.2, 3, 0],
      precipitation_probability_max: [80, 10, 0, 90, 20, 70, null],
    },
    daily_units: { precipitation_sum: 'mm' },
  };
}

describe('describeWeather', () => {
  it('maps WMO codes to words', () => {
    expect(describeWeather(0)).toBe('Clear sky');
    expect(describeWeather(73)).toBe('Snow');
    expect(describeWeather(95)).toBe('Thunderstorm');
  });
  it('handles unknown codes', () => {
    expect(describeWeather(1234)).toBe('Unknown conditions');
  });
});

describe('placeLabel', () => {
  it('joins name, region and country', () => {
    expect(placeLabel(toronto)).toBe('Toronto, Ontario, Canada');
  });
  it('skips missing and repeated parts', () => {
    expect(placeLabel({ name: 'Singapore', country: 'Singapore', latitude: 1.29, longitude: 103.85 })).toBe('Singapore');
  });
});

describe('URLs', () => {
  it('encodes the search term', () => {
    expect(geocodeUrl(' São Paulo ')).toContain('name=S%C3%A3o+Paulo');
  });
  it('asks for Celsius, km/h and mm by default', () => {
    const url = new URL(forecastUrl(toronto, 'celsius'));
    expect(url.searchParams.get('temperature_unit')).toBe('celsius');
    expect(url.searchParams.get('wind_speed_unit')).toBe('kmh');
    expect(url.searchParams.get('precipitation_unit')).toBe('mm');
    expect(url.searchParams.get('timezone')).toBe('auto');
  });
  it('switches to Fahrenheit, mph and inches', () => {
    const url = new URL(forecastUrl(toronto, 'fahrenheit'));
    expect(url.searchParams.get('temperature_unit')).toBe('fahrenheit');
    expect(url.searchParams.get('wind_speed_unit')).toBe('mph');
    expect(url.searchParams.get('precipitation_unit')).toBe('inch');
  });
});

describe('nextHours', () => {
  const times = ['2026-12-19T20:00', '2026-12-19T21:00', '2026-12-19T22:00', '2026-12-19T23:00', '2026-12-20T00:00'];
  const temps = [1, 2, 3, 4, 5];

  it('starts at the current hour even when the current time has minutes', () => {
    expect(nextHours(times, temps, '2026-12-19T22:45', 2)).toEqual([
      { time: '2026-12-19T22:00', temperature: 3 },
      { time: '2026-12-19T23:00', temperature: 4 },
    ]);
  });
  it('crosses midnight', () => {
    expect(nextHours(times, temps, '2026-12-19T23:00', 5).map((h) => h.temperature)).toEqual([4, 5]);
  });
  it('falls back to the start when the current time is outside the data', () => {
    expect(nextHours(times, temps, '2027-01-01T00:00', 1)).toEqual([{ time: times[0], temperature: 1 }]);
  });
});

describe('formatting', () => {
  it.each([
    ['2026-12-19T00:00', '12 AM'],
    ['2026-12-19T09:00', '9 AM'],
    ['2026-12-19T12:00', '12 PM'],
    ['2026-12-19T15:00', '3 PM'],
  ])('formatHour(%s) is %s', (input, expected) => {
    expect(formatHour(input)).toBe(expected);
  });
  it('names the weekday', () => {
    expect(formatDay('2026-12-21')).toBe('Monday');
    expect(formatDay('2026-12-25')).toBe('Friday');
  });
});

describe('parseForecast', () => {
  it('returns 24 hours from the current hour and 7 days', () => {
    const forecast = parseForecast(sampleResponse());
    expect(forecast.hourly).toHaveLength(24);
    expect(forecast.hourly[0]).toEqual({ time: '2026-12-19T22:00', temperature: 22 });
    expect(forecast.daily).toHaveLength(7);
    expect(forecast.daily[6].precipitationChance).toBeNull();
    expect(forecast.current).toMatchObject({ temperature: -3.4, feelsLike: -8.9, humidity: 71, windSpeed: 18.2 });
    expect(forecast.units).toEqual({ temperature: '°C', wind: 'km/h', precipitation: 'mm' });
  });
});

describe('network helpers', () => {
  it('searchCity returns the first match', async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse({ results: [{ ...toronto, id: 1, population: 2 }] }));
    await expect(searchCity('toronto', fetchMock)).resolves.toEqual(toronto);
    expect(fetchMock.mock.calls[0][0]).toContain('geocoding-api.open-meteo.com');
  });
  it('searchCity returns null when nothing matches', async () => {
    await expect(searchCity('qqqq', jest.fn().mockResolvedValue(jsonResponse({})))).resolves.toBeNull();
  });
  it('searchCity skips blank input without a request', async () => {
    const fetchMock = jest.fn();
    await expect(searchCity('   ', fetchMock)).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('fetchForecast throws on an HTTP error', async () => {
    await expect(fetchForecast(toronto, 'celsius', jest.fn().mockResolvedValue(jsonResponse({}, 503)))).rejects.toThrow('503');
  });
  it('reverseGeocode names the city', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({ city: 'Richmond Hill', principalSubdivision: 'Ontario', countryName: 'Canada' }),
    );
    await expect(reverseGeocode(43.88, -79.44, fetchMock)).resolves.toEqual({
      name: 'Richmond Hill',
      admin1: 'Ontario',
      country: 'Canada',
      latitude: 43.88,
      longitude: -79.44,
    });
  });
  it('reverseGeocode falls back to "My location" on failure', async () => {
    const place = await reverseGeocode(1, 2, jest.fn().mockRejectedValue(new Error('offline')));
    expect(place).toEqual({ name: 'My location', latitude: 1, longitude: 2 });
  });
});
