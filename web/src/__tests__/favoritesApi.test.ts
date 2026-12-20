import { createFavoritesApi, favoriteIdFor, FavoritesApiError, getClientId } from '../lib/favoritesApi';

const CLIENT = '3f2b8c1e-4d5a-4b6c-9e7f-0a1b2c3d4e5f';
const toronto = { name: 'Toronto', admin1: 'Ontario', country: 'Canada', latitude: 43.70011, longitude: -79.4163 };

function response(status: number, body?: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (body === undefined) throw new SyntaxError('no body');
      return body;
    },
  } as Response;
}

describe('getClientId', () => {
  beforeEach(() => localStorage.clear());

  it('creates an id once and reuses it', () => {
    const makeId = jest.fn().mockReturnValue(CLIENT);
    expect(getClientId(localStorage, makeId)).toBe(CLIENT);
    expect(getClientId(localStorage, makeId)).toBe(CLIENT);
    expect(makeId).toHaveBeenCalledTimes(1);
  });

  it('makes a valid UUID by default', () => {
    expect(getClientId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('createFavoritesApi', () => {
  it('lists favourites with the client id header', async () => {
    const fetchMock = jest.fn().mockResolvedValue(response(200, []));
    await createFavoritesApi(CLIENT, fetchMock).list();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/favorites');
    expect(init.headers['x-client-id']).toBe(CLIENT);
  });

  it('posts only the fields the API needs', async () => {
    const saved = { ...toronto, id: '43.70_-79.42', createdAt: '2026-12-20T03:00:00.000Z' };
    const fetchMock = jest.fn().mockResolvedValue(response(201, saved));
    const result = await createFavoritesApi(CLIENT, fetchMock).add({ ...toronto, extra: 'x' } as never);
    expect(result).toEqual(saved);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(toronto);
  });

  it('deletes by id', async () => {
    const fetchMock = jest.fn().mockResolvedValue(response(204));
    await createFavoritesApi(CLIENT, fetchMock).remove('43.70_-79.42');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/favorites/43.70_-79.42');
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
  });

  it('surfaces the API error message and status', async () => {
    const fetchMock = jest.fn().mockResolvedValue(response(409, { error: 'You can save up to 20 favourites.' }));
    const error = await createFavoritesApi(CLIENT, fetchMock).add(toronto).catch((e) => e);
    expect(error).toBeInstanceOf(FavoritesApiError);
    expect(error.status).toBe(409);
    expect(error.message).toBe('You can save up to 20 favourites.');
  });

  it('handles a non-JSON error (API not running)', async () => {
    const fetchMock = jest.fn().mockResolvedValue(response(502));
    await expect(createFavoritesApi(CLIENT, fetchMock).list()).rejects.toThrow('Favourites request failed (502).');
  });
});

describe('favoriteIdFor', () => {
  it('matches the API rounding', () => {
    expect(favoriteIdFor(43.70011, -79.4163)).toBe('43.70_-79.42');
    expect(favoriteIdFor(-0.001, 0)).toBe('0.00_0.00');
  });
});
