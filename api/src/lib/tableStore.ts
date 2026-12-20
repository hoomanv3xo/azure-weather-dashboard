import { TableClient, odata } from '@azure/data-tables';
import { byCreatedAt, Favorite, FavoritesStore } from './store';

/**
 * Azure Table Storage implementation.
 *   PartitionKey = client id (one partition per visitor)
 *   RowKey       = favourite id (rounded coordinates)
 * Runs locally against Azurite with "UseDevelopmentStorage=true".
 */
interface FavoriteEntity {
  partitionKey: string;
  rowKey: string;
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  createdAt: string;
}

const statusOf = (err: unknown) => (err as { statusCode?: number } | null)?.statusCode;

function toFavorite(e: FavoriteEntity): Favorite {
  const favorite: Favorite = {
    id: e.rowKey,
    name: e.name,
    latitude: e.latitude,
    longitude: e.longitude,
    createdAt: e.createdAt,
  };
  if (e.country) favorite.country = e.country;
  if (e.admin1) favorite.admin1 = e.admin1;
  return favorite;
}

export class TableFavoritesStore implements FavoritesStore {
  private ready?: Promise<void>;

  constructor(private readonly client: TableClient) {}

  static fromConnectionString(connectionString: string, tableName = 'favorites'): TableFavoritesStore {
    const isLocal =
      /UseDevelopmentStorage=true/i.test(connectionString) ||
      /DefaultEndpointsProtocol=http;/i.test(connectionString);
    const client = TableClient.fromConnectionString(connectionString, tableName, {
      allowInsecureConnection: isLocal, // Azurite uses plain http on 127.0.0.1
    });
    return new TableFavoritesStore(client);
  }

  /** Creates the table on first use (once per process). */
  private ensureTable(): Promise<void> {
    if (!this.ready) {
      this.ready = this.client.createTable().then(
        () => undefined,
        (err) => {
          if (statusOf(err) === 409) return; // already exists
          this.ready = undefined;
          throw err;
        },
      );
    }
    return this.ready;
  }

  async list(clientId: string): Promise<Favorite[]> {
    await this.ensureTable();
    const results: Favorite[] = [];
    const entities = this.client.listEntities<FavoriteEntity>({
      queryOptions: { filter: odata`PartitionKey eq ${clientId}` },
    });
    for await (const entity of entities) results.push(toFavorite(entity));
    return results.sort(byCreatedAt);
  }

  async get(clientId: string, id: string): Promise<Favorite | undefined> {
    await this.ensureTable();
    try {
      return toFavorite(await this.client.getEntity<FavoriteEntity>(clientId, id));
    } catch (err) {
      if (statusOf(err) === 404) return undefined;
      throw err;
    }
  }

  async upsert(clientId: string, favorite: Favorite): Promise<void> {
    await this.ensureTable();
    const entity: FavoriteEntity = {
      partitionKey: clientId,
      rowKey: favorite.id,
      name: favorite.name,
      latitude: favorite.latitude,
      longitude: favorite.longitude,
      createdAt: favorite.createdAt,
    };
    if (favorite.country) entity.country = favorite.country;
    if (favorite.admin1) entity.admin1 = favorite.admin1;
    await this.client.upsertEntity(entity, 'Replace');
  }

  async remove(clientId: string, id: string): Promise<boolean> {
    await this.ensureTable();
    try {
      await this.client.deleteEntity(clientId, id);
      return true;
    } catch (err) {
      if (statusOf(err) === 404) return false;
      throw err;
    }
  }
}
