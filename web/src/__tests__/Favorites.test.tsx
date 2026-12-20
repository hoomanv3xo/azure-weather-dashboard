import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import Favorites from '../components/Favorites';
import type { Favorite } from '../lib/favoritesApi';

const favorites: Favorite[] = [
  { id: '43.70_-79.42', name: 'Toronto', admin1: 'Ontario', country: 'Canada', latitude: 43.7, longitude: -79.42, createdAt: '2026-12-20T01:00:00Z' },
  { id: '45.42_-75.70', name: 'Ottawa', admin1: 'Ontario', country: 'Canada', latitude: 45.42, longitude: -75.7, createdAt: '2026-12-20T02:00:00Z' },
];

describe('Favorites', () => {
  it('shows an empty state', () => {
    render(<Favorites favorites={[]} onSelect={jest.fn()} onRemove={jest.fn()} />);
    expect(screen.getByText(/No favourites yet/)).toBeInTheDocument();
  });

  it('gives every button a clear name and passes axe', async () => {
    const { container } = render(<Favorites favorites={favorites} onSelect={jest.fn()} onRemove={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Show weather for Ottawa, Ontario, Canada' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Ottawa, Ontario, Canada from favourites' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('selects and removes with the keyboard', async () => {
    const onSelect = jest.fn();
    const onRemove = jest.fn();
    render(<Favorites favorites={favorites} onSelect={onSelect} onRemove={onRemove} />);

    screen.getByRole('button', { name: /Show weather for Toronto/ }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith(favorites[0]);

    await userEvent.tab(); // moves to "Remove Toronto"
    await userEvent.keyboard(' ');
    expect(onRemove).toHaveBeenCalledWith(favorites[0]);
  });

  it('shows an error message', () => {
    render(<Favorites favorites={[]} error="Favourites are unavailable." onSelect={jest.fn()} onRemove={jest.fn()} />);
    expect(screen.getByText('Favourites are unavailable.')).toBeInTheDocument();
  });
});
