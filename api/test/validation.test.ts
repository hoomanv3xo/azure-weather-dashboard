import {
  favoriteIdFor,
  validateClientId,
  validateFavoriteId,
  validateFavoriteInput,
} from '../src/lib/validation';

const CLIENT = '3f2b8c1e-4d5a-4b6c-9e7f-0a1b2c3d4e5f';

describe('validateClientId', () => {
  it('accepts a UUID and lower-cases it', () => {
    expect(validateClientId(CLIENT.toUpperCase())).toEqual({ ok: true, value: CLIENT });
  });
  it.each([null, undefined, '', 'abc', "1' or '1'='1"])('rejects %p', (value) => {
    expect(validateClientId(value as string).ok).toBe(false);
  });
});

describe('validateFavoriteInput', () => {
  const toronto = { name: ' Toronto ', country: 'Canada', admin1: 'Ontario', latitude: 43.70011, longitude: -79.4163 };

  it('accepts a valid city and trims text', () => {
    const result = validateFavoriteInput(toronto);
    expect(result).toEqual({ ok: true, value: { ...toronto, name: 'Toronto' } });
  });

  it('drops empty optional fields', () => {
    const result = validateFavoriteInput({ name: 'Paris', country: '', latitude: 48.85, longitude: 2.35 });
    expect(result).toEqual({ ok: true, value: { name: 'Paris', latitude: 48.85, longitude: 2.35 } });
  });

  it.each([
    ['not an object', 'Toronto'],
    ['an array', []],
    ['missing name', { latitude: 1, longitude: 1 }],
    ['blank name', { name: '   ', latitude: 1, longitude: 1 }],
    ['long name', { name: 'x'.repeat(101), latitude: 1, longitude: 1 }],
    ['latitude as text', { name: 'A', latitude: '43', longitude: 1 }],
    ['latitude out of range', { name: 'A', latitude: 91, longitude: 1 }],
    ['longitude out of range', { name: 'A', latitude: 1, longitude: -181 }],
    ['NaN longitude', { name: 'A', latitude: 1, longitude: NaN }],
    ['country as number', { name: 'A', country: 5, latitude: 1, longitude: 1 }],
  ])('rejects %s', (_label, body) => {
    expect(validateFavoriteInput(body).ok).toBe(false);
  });
});

describe('favourite ids', () => {
  it('rounds coordinates to two decimals', () => {
    expect(favoriteIdFor(43.70011, -79.4163)).toBe('43.70_-79.42');
  });
  it('never produces "-0.00"', () => {
    expect(favoriteIdFor(-0.001, 0.001)).toBe('0.00_0.00');
  });
  it('accepts ids it creates and rejects anything else', () => {
    expect(validateFavoriteId(favoriteIdFor(-33.86785, 151.20732)).ok).toBe(true);
    expect(validateFavoriteId('../etc/passwd').ok).toBe(false);
    expect(validateFavoriteId(undefined).ok).toBe(false);
  });
});
