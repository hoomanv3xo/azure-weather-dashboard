import { FavoritesStore, InMemoryFavoritesStore } from './store';
import { TableFavoritesStore } from './tableStore';

let store: FavoritesStore | undefined;

/**
 * Picks the storage from the FAVORITES_STORAGE_CONNECTION app setting:
 *   - a Storage account connection string (or UseDevelopmentStorage=true for Azurite)
 *   - "memory" for a throwaway demo (data is lost when the host restarts)
 */
export function getStore(): FavoritesStore {
  if (store) return store;
  const setting = process.env.FAVORITES_STORAGE_CONNECTION;
  if (!setting) {
    throw new Error('FAVORITES_STORAGE_CONNECTION is not set.');
  }
  store = setting === 'memory' ? new InMemoryFavoritesStore() : TableFavoritesStore.fromConnectionString(setting);
  return store;
}
