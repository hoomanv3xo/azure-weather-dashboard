import type { Favorite } from '../lib/favoritesApi';
import { placeLabel } from '../lib/weather';

interface Props {
  favorites: Favorite[];
  error?: string;
  busy?: boolean;
  onSelect: (favorite: Favorite) => void;
  onRemove: (favorite: Favorite) => void;
}

export default function Favorites({ favorites, error, busy = false, onSelect, onRemove }: Props) {
  return (
    <section className="card favorites" aria-labelledby="favorites-heading">
      <h2 id="favorites-heading">Favourites</h2>
      {error ? (
        <p className="error">{error}</p>
      ) : favorites.length === 0 ? (
        <p className="muted">No favourites yet. Search for a city and save it.</p>
      ) : (
        <ul>
          {favorites.map((favorite) => {
            const label = placeLabel(favorite);
            return (
              <li key={favorite.id}>
                <button type="button" className="link" onClick={() => onSelect(favorite)}>
                  <span className="visually-hidden">Show weather for </span>
                  {label}
                </button>
                <button
                  type="button"
                  className="remove"
                  onClick={() => onRemove(favorite)}
                  disabled={busy}
                  aria-label={`Remove ${label} from favourites`}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
