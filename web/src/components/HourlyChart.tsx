import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatHour, HourPoint } from '../lib/weather';

interface Props {
  hours: HourPoint[];
  unitLabel: string;
}

export default function HourlyChart({ hours, unitLabel }: Props) {
  const data = hours.map((h) => ({ hour: formatHour(h.time), temperature: Math.round(h.temperature) }));
  const temps = data.map((d) => d.temperature);
  const summary = temps.length
    ? `Next 24 hours: low ${Math.min(...temps)}${unitLabel}, high ${Math.max(...temps)}${unitLabel}.`
    : 'No hourly data.';

  return (
    <section className="card" aria-labelledby="hourly-heading">
      <h2 id="hourly-heading">Next 24 hours</h2>
      <figure>
        {/* The chart is a picture for sighted users; the summary and table below carry the same data. */}
        <div className="chart" aria-hidden="true">
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
              <CartesianGrid stroke="#d5dbe5" strokeDasharray="3 3" />
              <XAxis dataKey="hour" interval={2} tick={{ fill: '#3b4658', fontSize: 12 }} />
              <YAxis unit={unitLabel} tick={{ fill: '#3b4658', fontSize: 12 }} width={56} />
              <Tooltip formatter={(value) => [`${value}${unitLabel}`, 'Temperature']} />
              <Line type="monotone" dataKey="temperature" stroke="#1d4ed8" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <figcaption>{summary}</figcaption>
      </figure>
      <details>
        <summary>Show hourly temperatures as a table</summary>
        <table>
          <caption className="visually-hidden">Hourly temperature, next 24 hours</caption>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Temperature</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={hours[i].time}>
                <th scope="row">{d.hour}</th>
                <td>
                  {d.temperature}
                  {unitLabel}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
