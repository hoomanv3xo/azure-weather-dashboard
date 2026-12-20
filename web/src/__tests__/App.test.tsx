import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

// Recharts measures its container; jsdom has no layout, so give it a stub.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const CLIENT = '3f2b8c1e-4d5a-4b6c-9e7f-0a1b2c3d4e5f';

function forecastBody() {
  const hours = Array.from({ length: 48 }, (_, i) => `2026-12-${19 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`);
  const days = ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'];
  return {
    current: { time: '2026-12-19T22:00', temperature_2m: -3.4, apparent_temperature: -8.9, relative_humidity_2m: 71, wind_speed_10m: 18.2, weather_code: 71 },
    current_units: { temperature_2m: '°C', wind_speed_10m: 'km/h' },
    hourly: { time: hours, temperature_2m: hours.map(() => -4) },
    daily: {
      time: days,
      weather_code: days.map(() => 3),
      temperature_2m_max: days.map(() => 0),
      temperature_2m_min: days.map(() => -6),
      precipitation_sum: days.map(() => 0),
      precipitation_probability_max: days.map(() => 10),
    },
    daily_units: { precipitation_sum: 'mm' },
  };
}

const json = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 300, status, json: async () => body } as Response);

/** A fake back end: Open-Meteo for weather, and an in-memory /api/favorites. */
function fakeBackend(apiUp = true) {
  const saved: unknown[] = [];
  return jest.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('https://api.open-meteo.com')) return json(200, forecastBody());
    if (!url.startsWith('/api/favorites')) return json(404, {});
    if (!apiUp) return Promise.resolve({ ok: false, status: 502, json: async () => { throw new Error('html'); } } as unknown as Response);
    const headers = init?.headers as Record<string, string>;
    expect(headers['x-client-id']).toBe(CLIENT);
    if (!init?.method || init.method === 'GET') return json(200, saved);
    if (init.method === 'POST') {
      const fav = { ...JSON.parse(String(init.body)), id: '43.70_-79.42', createdAt: '2026-12-20T03:00:00Z' };
      saved.push(fav);
      return json(201, fav);
    }
    saved.length = 0;
    return json(204);
  });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('weather-dashboard.client-id', CLIENT);
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub;
});

it('shows Toronto weather and saves it to favourites through the API', async () => {
  globalThis.fetch = fakeBackend() as typeof fetch;
  render(<App />);

  expect(await screen.findByRole('heading', { level: 2, name: 'Toronto, Ontario, Canada' })).toBeInTheDocument();
  expect(screen.getByText('Light snow')).toBeInTheDocument();
  expect(screen.getByText(/No favourites yet/)).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /Save to favourites/ }));

  const favourites = screen.getByRole('region', { name: 'Favourites' });
  expect(await within(favourites).findByRole('button', { name: /Show weather for Toronto/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Saved to favourites/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Saved Toronto to favourites.');

  await userEvent.click(within(favourites).getByRole('button', { name: /Remove Toronto/ }));
  expect(await within(favourites).findByText(/No favourites yet/)).toBeInTheDocument();
});

it('still shows the weather when the favourites API is not running', async () => {
  globalThis.fetch = fakeBackend(false) as typeof fetch;
  render(<App />);
  expect(await screen.findByText(/Favourites are unavailable/)).toBeInTheDocument();
  expect(await screen.findByRole('heading', { level: 2, name: 'Toronto, Ontario, Canada' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Save to favourites/ })).not.toBeInTheDocument();
});
