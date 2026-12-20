import type { Place } from './weather';

/** A saved city, as returned by the Azure Functions API. */
export interface Favorite extends Place {
  id: string;
  createdAt: string;
}

export class FavoritesApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'FavoritesApiError';
  }
}

const CLIENT_ID_KEY = 'weather-dashboard.client-id';

function randomUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // Fallback for older browsers: RFC 4122 version 4 from random bytes.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Each browser gets a random id, kept in localStorage, so each visitor has their own list.
 * This is not sign-in: see the README for adding Static Web Apps authentication.
 */
export function getClientId(storage: Storage = localStorage, makeId: () => string = randomUuid): string {
  let id = storage.getItem(CLIENT_ID_KEY);
  if (!id) {
    id = makeId();
    storage.setItem(CLIENT_ID_KEY, id);
  }
  return id;
}

export interface FavoritesApi {
  list(): Promise<Favorite[]>;
  add(place: Place): Promise<Favorite>;
  remove(id: string): Promise<void>;
}

export function createFavoritesApi(
  clientId: string,
  fetchImpl: typeof fetch = (...args) => fetch(...args),
  baseUrl = '/api',
): FavoritesApi {
  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const res = await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'x-client-id': clientId, ...init.headers },
    });
    if (!res.ok) {
      let message = `Favourites request failed (${res.status}).`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body.error) message = body.error;
      } catch {
        // Body was not JSON (for example, the API is not running).
      }
      throw new FavoritesApiError(message, res.status);
    }
    return res;
  }

  return {
    async list() {
      return (await (await call('/favorites')).json()) as Favorite[];
    },
    async add(place) {
      const { name, admin1, country, latitude, longitude } = place;
      const res = await call('/favorites', {
        method: 'POST',
        body: JSON.stringify({ name, admin1, country, latitude, longitude }),
      });
      return (await res.json()) as Favorite;
    },
    async remove(id) {
      await call(`/favorites/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  };
}

/** Same rounding as the API, so the UI can tell whether the shown place is already saved. */
export function favoriteIdFor(latitude: number, longitude: number): string {
  const fix = (n: number) => {
    const s = n.toFixed(2);
    return s === '-0.00' ? '0.00' : s;
  };
  return `${fix(latitude)}_${fix(longitude)}`;
}
