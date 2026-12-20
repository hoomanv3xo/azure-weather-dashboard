import { useCallback, useEffect, useMemo, useState } from 'react';
import CurrentConditions from './components/CurrentConditions';
import DailyForecast from './components/DailyForecast';
import Favorites from './components/Favorites';
import HourlyChart from './components/HourlyChart';
import SearchForm from './components/SearchForm';
import UnitToggle from './components/UnitToggle';
import { createFavoritesApi, Favorite, FavoritesApiError, favoriteIdFor, getClientId } from './lib/favoritesApi';
import { DEFAULT_PLACE, fetchForecast, Forecast, Place, placeLabel, reverseGeocode, searchCity, Unit } from './lib/weather';
import './App.css';

const UNIT_KEY = 'weather-dashboard.unit';
const API_DOWN_MESSAGE = 'Favourites are unavailable. If you are running locally, start the API (see the README).';

function savedUnit(): Unit {
  return localStorage.getItem(UNIT_KEY) === 'fahrenheit' ? 'fahrenheit' : 'celsius';
}

export default function App() {
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [unit, setUnit] = useState<Unit>(savedUnit);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const api = useMemo(() => createFavoritesApi(getClientId()), []);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [favoritesError, setFavoritesError] = useState('');
  const [favoritesAvailable, setFavoritesAvailable] = useState(true);
  const [favoritesBusy, setFavoritesBusy] = useState(false);

  // Load saved favourites from the Azure Functions API once.
  useEffect(() => {
    api
      .list()
      .then(setFavorites)
      .catch((err: unknown) => {
        setFavoritesAvailable(false);
        setFavoritesError(err instanceof FavoritesApiError && err.status === 500 ? err.message : API_DOWN_MESSAGE);
      });
  }, [api]);

  // Fetch the forecast whenever the place or unit changes.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchForecast(place, unit, undefined, controller.signal)
      .then((result) => {
        setForecast(result);
        setAnnouncement(`Showing weather for ${placeLabel(place)}.`);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load the forecast. Check your connection and try again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [place, unit]);

  const changeUnit = useCallback((next: Unit) => {
    setUnit(next);
    localStorage.setItem(UNIT_KEY, next);
  }, []);

  async function handleSearch(city: string) {
    setError('');
    setLoading(true);
    try {
      const found = await searchCity(city);
      if (found) setPlace(found);
      else {
        setError(`No city found for "${city}". Check the spelling and try again.`);
        setLoading(false);
      }
    } catch {
      setError('Search failed. Check your connection and try again.');
      setLoading(false);
    }
  }

  function handleUseLocation() {
    if (!('geolocation' in navigator)) {
      setError('Your browser does not support location.');
      return;
    }
    setError('');
    setAnnouncement('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        setPlace(await reverseGeocode(position.coords.latitude, position.coords.longitude));
      },
      () => setError('Location access was denied or is unavailable. You can search for a city instead.'),
      { timeout: 10000 },
    );
  }

  const currentId = favoriteIdFor(place.latitude, place.longitude);
  const isFavorite = favorites.some((f) => f.id === currentId);

  async function toggleFavorite() {
    setFavoritesBusy(true);
    setFavoritesError('');
    try {
      if (isFavorite) {
        await api.remove(currentId);
        setFavorites((list) => list.filter((f) => f.id !== currentId));
        setAnnouncement(`Removed ${place.name} from favourites.`);
      } else {
        const saved = await api.add(place);
        setFavorites((list) => [...list.filter((f) => f.id !== saved.id), saved]);
        setAnnouncement(`Saved ${place.name} to favourites.`);
      }
    } catch (err) {
      setFavoritesError(err instanceof FavoritesApiError ? err.message : API_DOWN_MESSAGE);
    } finally {
      setFavoritesBusy(false);
    }
  }

  async function removeFavorite(favorite: Favorite) {
    setFavoritesBusy(true);
    setFavoritesError('');
    try {
      await api.remove(favorite.id);
      setFavorites((list) => list.filter((f) => f.id !== favorite.id));
      setAnnouncement(`Removed ${favorite.name} from favourites.`);
    } catch (err) {
      setFavoritesError(err instanceof FavoritesApiError ? err.message : API_DOWN_MESSAGE);
    } finally {
      setFavoritesBusy(false);
    }
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to the weather
      </a>
      <header className="app-header">
        <h1>Weather Dashboard</h1>
      </header>

      <main id="main" tabIndex={-1}>
        <div className="controls">
          <SearchForm
            onSearch={handleSearch}
            onUseLocation={handleUseLocation}
            busy={loading}
            locationSupported={typeof navigator !== 'undefined' && 'geolocation' in navigator}
          />
          <UnitToggle unit={unit} onChange={changeUnit} />
        </div>

        {/* Screen readers hear status changes without moving focus. */}
        <p className="visually-hidden" role="status">
          {loading ? 'Loading forecast…' : announcement}
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="layout">
          <div className="primary">
            {forecast ? (
              <>
                <CurrentConditions
                  place={place}
                  forecast={forecast}
                  isFavorite={isFavorite}
                  favoritesAvailable={favoritesAvailable}
                  savingFavorite={favoritesBusy}
                  onToggleFavorite={toggleFavorite}
                />
                <HourlyChart hours={forecast.hourly} unitLabel={forecast.units.temperature} />
                <DailyForecast days={forecast.daily} units={forecast.units} />
              </>
            ) : (
              loading && <p className="muted">Loading forecast…</p>
            )}
          </div>
          <div className="sidebar">
            <Favorites
              favorites={favorites}
              error={favoritesError}
              busy={favoritesBusy}
              onSelect={(favorite) => setPlace(favorite)}
              onRemove={removeFavorite}
            />
          </div>
        </div>
      </main>

      <footer className="app-footer">
        <p>
          Weather data by <a href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0). Location names by BigDataCloud.
        </p>
      </footer>
    </>
  );
}
