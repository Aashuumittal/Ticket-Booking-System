import { useState } from 'react';
import { Button } from '../../components/Button';
import { SelectField, TextField } from '../../components/Field';
import type { EventSearchParams } from '../../api/types';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

export const EMPTY_FILTERS: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

/** How many filters are set, for the badge on the toggle. */
export function countActive(filters: EventSearchParams): number {
  return Object.values(filters).filter((value) => value !== undefined && value !== '').length;
}

/** The filters behind the toggle, so the panel stays one row until asked. */
function countAdvanced(filters: EventSearchParams): number {
  return [filters.venue, filters.from, filters.to, filters.minPrice, filters.maxPrice].filter(
    (value) => value !== undefined && value !== ''
  ).length;
}

export function EventFilters({
  filters,
  onChange,
}: {
  filters: EventSearchParams;
  onChange: (next: EventSearchParams) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const advanced = countAdvanced(filters);
  const active = countActive(filters);

  const set = <K extends keyof EventSearchParams>(key: K, value: EventSearchParams[K]) =>
    onChange({ ...filters, [key]: value });

  return (
    <section className="card p-4" aria-label="Search and filter events">
      {/* One compact row by default, so results stay near the top of the page. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <TextField
            label="Search events"
            type="search"
            placeholder="Search by event name"
            value={filters.name ?? ''}
            onChange={(event) => set('name', event.target.value)}
          />
        </div>

        <div className="flex items-end gap-3">
          <div className="flex-1 sm:w-44">
            <SelectField
              label="Category"
              value={filters.category ?? ''}
              onChange={(event) =>
                set('category', event.target.value as EventSearchParams['category'])
              }
            >
              <option value="">All categories</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </SelectField>
          </div>

          <Button
            variant="outline"
            onClick={() => setExpanded((open) => !open)}
            aria-expanded={expanded}
            aria-controls="advanced-filters"
            className="shrink-0"
          >
            Filters
            {advanced > 0 && (
              <span className="bg-accent ml-1.5 rounded-full px-1.5 text-xs text-white">
                {advanced}
              </span>
            )}
          </Button>
        </div>
      </div>

      {expanded && (
        <div
          id="advanced-filters"
          className="border-line mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <TextField
            label="Venue"
            placeholder="Any venue"
            value={filters.venue ?? ''}
            onChange={(event) => set('venue', event.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="Min price"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={filters.minPrice ?? ''}
              onChange={(event) => set('minPrice', event.target.value)}
            />
            <TextField
              label="Max price"
              type="number"
              min="0"
              step="0.01"
              placeholder="Any"
              value={filters.maxPrice ?? ''}
              onChange={(event) => set('maxPrice', event.target.value)}
            />
          </div>

          <TextField
            label="From date"
            type="date"
            value={filters.from ?? ''}
            onChange={(event) => set('from', event.target.value)}
          />
          <TextField
            label="To date"
            type="date"
            value={filters.to ?? ''}
            onChange={(event) => set('to', event.target.value)}
          />
        </div>
      )}

      {active > 0 && (
        <div className="border-line mt-4 flex items-center justify-between border-t pt-3">
          <p className="text-ink-faint text-sm">
            {active} filter{active > 1 ? 's' : ''} applied
          </p>
          <Button variant="ghost" size="sm" onClick={() => onChange(EMPTY_FILTERS)}>
            Clear all
          </Button>
        </div>
      )}
    </section>
  );
}
