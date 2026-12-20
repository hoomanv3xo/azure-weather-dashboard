/**
 * Runs against Azurite (local Azure Storage emulator).
 * 1) npm run azurite      (in one window)
 * 2) npm run test:integration
 */
import { TableFavoritesStore } from '../src/lib/tableStore';

const CLIENT = '3f2b8c1e-4d5a-4b6c-9e7f-0a1b2c3d4e5f';

describe('TableFavoritesStore (Azurite)', () => {
  const store = TableFavoritesStore.fromConnectionString('UseDevelopmentStorage=true', `favtest${Date.now()}`);

  it('creates, reads, lists and deletes a favourite', async () => {
    const fav = {
      id: '43.70_-79.42',
      name: 'Toronto',
      country: 'Canada',
      latitude: 43.70011,
      longitude: -79.4163,
      createdAt: new Date().toISOString(),
    };
    expect(await store.list(CLIENT)).toEqual([]);
    await store.upsert(CLIENT, fav);
    expect(await store.get(CLIENT, fav.id)).toEqual(fav);
    expect(await store.list(CLIENT)).toEqual([fav]);
    expect(await store.remove(CLIENT, fav.id)).toBe(true);
    expect(await store.remove(CLIENT, fav.id)).toBe(false);
    expect(await store.get(CLIENT, fav.id)).toBeUndefined();
  });
});
