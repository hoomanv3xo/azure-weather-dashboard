import type { Unit } from '../lib/weather';

interface Props {
  unit: Unit;
  onChange: (unit: Unit) => void;
}

const OPTIONS: { value: Unit; label: string }[] = [
  { value: 'celsius', label: '°C' },
  { value: 'fahrenheit', label: '°F' },
];

/** A native radio group: arrow keys move between options and screen readers announce the choice. */
export default function UnitToggle({ unit, onChange }: Props) {
  return (
    <fieldset className="unit-toggle">
      <legend>Temperature unit</legend>
      {OPTIONS.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name="unit"
            value={option.value}
            checked={unit === option.value}
            onChange={() => onChange(option.value)}
          />
          <span aria-hidden="true">{option.label}</span>
          <span className="visually-hidden">{option.value === 'celsius' ? 'Celsius' : 'Fahrenheit'}</span>
        </label>
      ))}
    </fieldset>
  );
}
