import { DayForecast, describeWeather, formatDay } from '../lib/weather';

interface Props {
  days: DayForecast[];
  units: { temperature: string; precipitation: string };
}

export default function DailyForecast({ days, units }: Props) {
  return (
    <section className="card" aria-labelledby="daily-heading">
      <h2 id="daily-heading">7-day forecast</h2>
      <ul className="daily">
        {days.map((day, i) => (
          <li key={day.date}>
            <span className="day">{i === 0 ? 'Today' : formatDay(day.date)}</span>
            <span className="desc">{describeWeather(day.weatherCode)}</span>
            <span className="range">
              <span className="visually-hidden">High </span>
              {Math.round(day.max)}
              {units.temperature}
              <span aria-hidden="true"> / </span>
              <span className="visually-hidden">, low </span>
              {Math.round(day.min)}
              {units.temperature}
            </span>
            <span className="precip">
              {day.precipitation} {units.precipitation}
              {day.precipitationChance !== null && ` (${day.precipitationChance}% chance)`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
