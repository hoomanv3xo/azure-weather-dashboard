import type { FavoriteInput } from './validation';

export interface Favorite extends FavoriteInput {
  id: string;
  createdAt: string;
}

/**
 * Storage sits behind this interface, so the handlers don't care whether
 * favourites live in Azure Table Storage, memory (tests) or, later, Azure SQL.
 */
export interface FavoritesStore {
  list(clientId: string): Promise<Favorite[]>;
  get(clientId: string, id: string): Promise<Favorite | undefined>;
  upsert(clientId: string, favorite: Favorite): Promise<void>;
  remove(clientId: string, id: string): Promise<boolean>;
}

export const byCreatedAt = (a: Favorite, b: Favorite) => a.createdAt.localeCompare(b.createdAt);

/** Used by the unit tests, and by `FAVORITES_STORAGE_CONNECTION=memory` for a quick demo. */
export class InMemoryFavoritesStore implements FavoritesStore {
  private readonly data = new Map<string, Map<string, Favorite>>();

  private bucket(clientId: string): Map<string, Favorite> {
    let bucket = this.data.get(clientId);
    if (!bucket) {
      bucket = new Map();
      this.data.set(clientId, bucket);
    }
    return bucket;
  }

  async list(clientId: string): Promise<Favorite[]> {
    return [...this.bucket(clientId).values()].sort(byCreatedAt);
  }

  async get(clientId: string, id: string): Promise<Favorite | undefined> {
    return this.bucket(clientId).get(id);
  }

  async upsert(clientId: string, favorite: Favorite): Promise<void> {
    this.bucket(clientId).set(favorite.id, { ...favorite });
  }

  async remove(clientId: string, id: string): Promise<boolean> {
    return this.bucket(clientId).delete(id);
  }
}
