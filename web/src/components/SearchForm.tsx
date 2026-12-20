import { FormEvent, useId, useState } from 'react';

interface Props {
  onSearch: (city: string) => void;
  onUseLocation: () => void;
  busy?: boolean;
  locationSupported?: boolean;
}

export default function SearchForm({ onSearch, onUseLocation, busy = false, locationSupported = true }: Props) {
  const [city, setCity] = useState('');
  const [hint, setHint] = useState('');
  const inputId = useId();
  const hintId = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = city.trim();
    if (!trimmed) {
      setHint('Type a city name to search.');
      return;
    }
    setHint('');
    onSearch(trimmed);
  }

  return (
    <form className="search" role="search" onSubmit={submit} noValidate>
      <label htmlFor={inputId}>City</label>
      <div className="search-row">
        <input
          id={inputId}
          type="search"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="e.g. Toronto"
          autoComplete="off"
          aria-describedby={hint ? hintId : undefined}
          aria-invalid={hint ? true : undefined}
        />
        <button type="submit" disabled={busy}>
          Search
        </button>
        {locationSupported && (
          <button type="button" className="secondary" onClick={onUseLocation} disabled={busy}>
            Use my location
          </button>
        )}
      </div>
      {hint && (
        <p id={hintId} className="hint">
          {hint}
        </p>
      )}
    </form>
  );
}
