import { HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { handleDeleteFavorite, handleFavorites } from '../src/lib/handlers';
import { FavoritesStore, InMemoryFavoritesStore } from '../src/lib/store';
import { MAX_FAVORITES } from '../src/lib/validation';

const CLIENT = '3f2b8c1e-4d5a-4b6c-9e7f-0a1b2c3d4e5f';
const OTHER_CLIENT = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const toronto = { name: 'Toronto', country: 'Canada', latitude: 43.70011, longitude: -79.4163 };

const context = () => new InvocationContext({ functionName: 'test', logHandler: () => undefined });

function request(method: string, opts: { body?: unknown; rawBody?: string; client?: string | null; id?: string } = {}) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.client !== null) headers['x-client-id'] = opts.client ?? CLIENT;
  const body = opts.rawBody ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body));
  return new HttpRequest({
    method,
    url: `http://localhost:7071/api/favorites${opts.id ? `/${opts.id}` : ''}`,
    headers,
    body: body === undefined ? undefined : { string: body },
    params: opts.id ? { id: opts.id } : {},
  });
}

const body = (res: HttpResponseInit) => res.jsonBody as any;

describe('favourites API handlers', () => {
  let store: InMemoryFavoritesStore;
  const getStore = () => store;

  beforeEach(() => {
    store = new InMemoryFavoritesStore();
  });

  it('starts with an empty list', async () => {
    const res = await handleFavorites(request('GET'), getStore, context());
    expect(res.status).toBe(200);
    expect(body(res)).toEqual([]);
  });

  it('saves a favourite (201) and lists it', async () => {
    const created = await handleFavorites(request('POST', { body: toronto }), getStore, context());
    expect(created.status).toBe(201);
    expect(body(created)).toMatchObject({ ...toronto, id: '43.70_-79.42' });
    expect(typeof body(created).createdAt).toBe('string');

    const listed = await handleFavorites(request('GET'), getStore, context());
    expect(body(listed)).toHaveLength(1);
  });

  it('saving the same city twice returns 200 and no duplicate', async () => {
    await handleFavorites(request('POST', { body: toronto }), getStore, context());
    const again = await handleFavorites(request('POST', { body: { ...toronto, latitude: 43.701 } }), getStore, context());
    expect(again.status).toBe(200);
    expect(await store.list(CLIENT)).toHaveLength(1);
  });

  it('keeps each visitor\'s list separate', async () => {
    await handleFavorites(request('POST', { body: toronto }), getStore, context());
    const other = await handleFavorites(request('GET', { client: OTHER_CLIENT }), getStore, context());
    expect(body(other)).toEqual([]);
  });

  it('rejects a missing or invalid client id with 400', async () => {
    expect((await handleFavorites(request('GET', { client: null }), getStore, context())).status).toBe(400);
    expect((await handleFavorites(request('GET', { client: 'nope' }), getStore, context())).status).toBe(400);
  });

  it('rejects invalid JSON and invalid fields with 400', async () => {
    const badJson = await handleFavorites(request('POST', { rawBody: '{not json' }), getStore, context());
    expect(badJson.status).toBe(400);
    const badField = await handleFavorites(request('POST', { body: { name: 'X', latitude: 200, longitude: 0 } }), getStore, context());
    expect(badField.status).toBe(400);
    expect(body(badField).error).toMatch(/latitude/);
  });

  it(`stops at ${MAX_FAVORITES} favourites with 409`, async () => {
    for (let i = 0; i < MAX_FAVORITES; i++) {
      const res = await handleFavorites(request('POST', { body: { name: `City ${i}`, latitude: i, longitude: i } }), getStore, context());
      expect(res.status).toBe(201);
    }
    const tooMany = await handleFavorites(request('POST', { body: toronto }), getStore, context());
    expect(tooMany.status).toBe(409);
  });

  it('deletes a favourite (204), then 404 when it is gone', async () => {
    await handleFavorites(request('POST', { body: toronto }), getStore, context());
    const deleted = await handleDeleteFavorite(request('DELETE', { id: '43.70_-79.42' }), getStore, context());
    expect(deleted.status).toBe(204);
    const again = await handleDeleteFavorite(request('DELETE', { id: '43.70_-79.42' }), getStore, context());
    expect(again.status).toBe(404);
  });

  it('rejects a malformed id on delete with 400', async () => {
    const res = await handleDeleteFavorite(request('DELETE', { id: 'drop-table' }), getStore, context());
    expect(res.status).toBe(400);
  });

  it('returns 500 without leaking details when storage fails', async () => {
    const broken: FavoritesStore = {
      list: () => Promise.reject(new Error('connection string secret here')),
      get: () => Promise.reject(new Error('x')),
      upsert: () => Promise.reject(new Error('x')),
      remove: () => Promise.reject(new Error('x')),
    };
    const res = await handleFavorites(request('GET'), () => broken, context());
    expect(res.status).toBe(500);
    expect(JSON.stringify(body(res))).not.toMatch(/secret/);
  });

  it('returns 500 when storage is not configured', async () => {
    const res = await handleFavorites(request('GET'), () => { throw new Error('not set'); }, context());
    expect(res.status).toBe(500);
  });
});
