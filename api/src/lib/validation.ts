/**
 * Input validation for the favourites API.
 * Pure functions, so they are easy to unit test.
 */

export const MAX_FAVORITES = 20;
const MAX_TEXT_LENGTH = 100;
const CLIENT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FAVORITE_ID_PATTERN = /^-?\d{1,2}\.\d{2}_-?\d{1,3}\.\d{2}$/;

export interface FavoriteInput {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T>(error: string): Result<T> => ({ ok: false, error });

/** The browser sends a random UUID in the x-client-id header so each visitor gets their own list. */
export function validateClientId(value: string | null | undefined): Result<string> {
  if (!value) return fail('Missing x-client-id header.');
  if (!CLIENT_ID_PATTERN.test(value)) return fail('x-client-id must be a UUID.');
  return ok(value.toLowerCase());
}

function optionalText(value: unknown, field: string): Result<string | undefined> {
  if (value === undefined || value === null || value === '') return ok(undefined);
  if (typeof value !== 'string') return fail(`${field} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > MAX_TEXT_LENGTH) return fail(`${field} must be ${MAX_TEXT_LENGTH} characters or fewer.`);
  return ok(trimmed || undefined);
}

function coordinate(value: unknown, field: string, limit: number): Result<number> {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fail(`${field} must be a number.`);
  if (value < -limit || value > limit) return fail(`${field} must be between -${limit} and ${limit}.`);
  return ok(value);
}

export function validateFavoriteInput(body: unknown): Result<FavoriteInput> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return fail('Request body must be a JSON object.');
  }
  const raw = body as Record<string, unknown>;

  if (typeof raw.name !== 'string' || raw.name.trim() === '') return fail('name is required.');
  const name = raw.name.trim();
  if (name.length > MAX_TEXT_LENGTH) return fail(`name must be ${MAX_TEXT_LENGTH} characters or fewer.`);

  const country = optionalText(raw.country, 'country');
  if (!country.ok) return country;
  const admin1 = optionalText(raw.admin1, 'admin1');
  if (!admin1.ok) return admin1;
  const latitude = coordinate(raw.latitude, 'latitude', 90);
  if (!latitude.ok) return latitude;
  const longitude = coordinate(raw.longitude, 'longitude', 180);
  if (!longitude.ok) return longitude;

  const value: FavoriteInput = { name, latitude: latitude.value, longitude: longitude.value };
  if (country.value) value.country = country.value;
  if (admin1.value) value.admin1 = admin1.value;
  return ok(value);
}

/**
 * Favourites are keyed by rounded coordinates (about 1 km), so saving
 * the same city twice does not create a duplicate.
 */
export function favoriteIdFor(latitude: number, longitude: number): string {
  const fix = (n: number) => {
    const s = n.toFixed(2);
    return s === '-0.00' ? '0.00' : s;
  };
  return `${fix(latitude)}_${fix(longitude)}`;
}

export function validateFavoriteId(value: string | undefined): Result<string> {
  if (!value || !FAVORITE_ID_PATTERN.test(value)) return fail('Invalid favourite id.');
  return ok(value);
}
