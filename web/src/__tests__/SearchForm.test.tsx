import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import SearchForm from '../components/SearchForm';
import UnitToggle from '../components/UnitToggle';

describe('SearchForm', () => {
  it('has a labelled search box and no accessibility violations', async () => {
    const { container } = render(<SearchForm onSearch={jest.fn()} onUseLocation={jest.fn()} />);
    expect(screen.getByRole('searchbox', { name: 'City' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('searches with the keyboard alone (type, then Enter)', async () => {
    const onSearch = jest.fn();
    render(<SearchForm onSearch={onSearch} onUseLocation={jest.fn()} />);
    await userEvent.tab();
    expect(screen.getByRole('searchbox', { name: 'City' })).toHaveFocus();
    await userEvent.keyboard('  Halifax {Enter}');
    expect(onSearch).toHaveBeenCalledWith('Halifax');
  });

  it('explains an empty search instead of sending it', async () => {
    const onSearch = jest.fn();
    render(<SearchForm onSearch={onSearch} onUseLocation={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(onSearch).not.toHaveBeenCalled();
    const input = screen.getByRole('searchbox', { name: 'City' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Type a city name to search.');
  });

  it('calls onUseLocation', async () => {
    const onUseLocation = jest.fn();
    render(<SearchForm onSearch={jest.fn()} onUseLocation={onUseLocation} />);
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(onUseLocation).toHaveBeenCalled();
  });

  it('hides the location button when the browser has no geolocation', () => {
    render(<SearchForm onSearch={jest.fn()} onUseLocation={jest.fn()} locationSupported={false} />);
    expect(screen.queryByRole('button', { name: 'Use my location' })).not.toBeInTheDocument();
  });
});

describe('UnitToggle', () => {
  it('is a labelled radio group that switches units', async () => {
    const onChange = jest.fn();
    const { container } = render(<UnitToggle unit="celsius" onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Temperature unit' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Celsius/ })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /Fahrenheit/ }));
    expect(onChange).toHaveBeenCalledWith('fahrenheit');
    expect(await axe(container)).toHaveNoViolations();
  });
});
