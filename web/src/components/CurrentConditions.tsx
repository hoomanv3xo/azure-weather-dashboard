import { describeWeather, Forecast, Place, placeLabel } from '../lib/weather';

interface Props {
  place: Place;
  forecast: Forecast;
  isFavorite: boolean;
  favoritesAvailable: boolean;
  savingFavorite: boolean;
  onToggleFavorite: () => void;
}

export default function CurrentConditions({ place, forecast, isFavorite, favoritesAvailable, savingFavorite, onToggleFavorite }: Props) {
  const { current, units } = forecast;
  return (
    <section className="card current" aria-labelledby="current-heading">
      <div className="current-header">
        <h2 id="current-heading">{placeLabel(place)}</h2>
        {favoritesAvailable && (
          <button type="button" className="secondary" onClick={onToggleFavorite} disabled={savingFavorite} aria-pressed={isFavorite}>
            {isFavorite ? '★ Saved to favourites' : '☆ Save to favourites'}
          </button>
        )}
      </div>
      <p className="temperature">
        {Math.round(current.temperature)}
        {units.temperature}
        <span className="conditions">{describeWeather(current.weatherCode)}</span>
      </p>
      <dl className="stats">
        <div>
          <dt>Feels like</dt>
          <dd>
            {Math.round(current.feelsLike)}
            {units.temperature}
          </dd>
        </div>
        <div>
          <dt>Humidity</dt>
          <dd>{current.humidity}%</dd>
        </div>
        <div>
          <dt>Wind</dt>
          <dd>
            {Math.round(current.windSpeed)} {units.wind}
          </dd>
        </div>
      </dl>
    </section>
  );
}
