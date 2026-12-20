import type { HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import type { Favorite, FavoritesStore } from './store';
import {
  favoriteIdFor,
  MAX_FAVORITES,
  validateClientId,
  validateFavoriteId,
  validateFavoriteInput,
} from './validation';

export const CLIENT_ID_HEADER = 'x-client-id';

function json(status: number, body: unknown): HttpResponseInit {
  return { status, jsonBody: body, headers: { 'Cache-Control': 'no-store' } };
}

function problem(status: number, message: string): HttpResponseInit {
  return json(status, { error: message });
}

/** Set DEBUG_ERRORS=true in the app settings to show the underlying error (temporary troubleshooting only). */
function unavailable(err: unknown): HttpResponseInit {
  let message = 'Favourites are unavailable right now.';
  if (process.env.DEBUG_ERRORS === 'true') {
    const e = err as { name?: string; code?: string; statusCode?: number; message?: string } | null;
    message += ` [${e?.name ?? 'Error'} ${e?.code ?? ''} ${e?.statusCode ?? ''}: ${String(e?.message ?? err).slice(0, 300)}]`;
  }
  return problem(500, message);
}

/** GET /api/favorites and POST /api/favorites */
export async function handleFavorites(
  request: HttpRequest,
  getStore: () => FavoritesStore,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  const client = validateClientId(request.headers.get(CLIENT_ID_HEADER));
  if (!client.ok) return problem(400, client.error);

  try {
    const store = getStore();

    if (request.method === 'GET') {
      return json(200, await store.list(client.value));
    }

    if (request.method === 'POST') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return problem(400, 'Request body must be valid JSON.');
      }
      const input = validateFavoriteInput(body);
      if (!input.ok) return problem(400, input.error);

      const id = favoriteIdFor(input.value.latitude, input.value.longitude);
      const existing = await store.get(client.value, id);
      if (existing) return json(200, existing); // saving twice is harmless

      const current = await store.list(client.value);
      if (current.length >= MAX_FAVORITES) {
        return problem(409, `You can save up to ${MAX_FAVORITES} favourites. Remove one first.`);
      }

      const favorite: Favorite = { ...input.value, id, createdAt: new Date().toISOString() };
      await store.upsert(client.value, favorite);
      return json(201, favorite);
    }

    return problem(405, 'Method not allowed.');
  } catch (err) {
    context.error('Favourites request failed', err);
    return unavailable(err);
  }
}

/** DELETE /api/favorites/{id} */
export async function handleDeleteFavorite(
  request: HttpRequest,
  getStore: () => FavoritesStore,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  const client = validateClientId(request.headers.get(CLIENT_ID_HEADER));
  if (!client.ok) return problem(400, client.error);
  const id = validateFavoriteId(request.params.id);
  if (!id.ok) return problem(400, id.error);

  try {
    const removed = await getStore().remove(client.value, id.value);
    return removed ? { status: 204 } : problem(404, 'Favourite not found.');
  } catch (err) {
    context.error('Delete favourite failed', err);
    return unavailable(err);
  }
}
