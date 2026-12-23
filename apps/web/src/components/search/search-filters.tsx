'use client';

import {
  useState,
} from 'react';
import {
  Check,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  PlaceCategorySummary,
} from '@/lib/student/place-data';

export function SearchFilters({
  categories,
  resultCount,
  selectedCategory,
  onSelectCategory,
}: {
  categories: PlaceCategorySummary[];
  resultCount: number;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}) {
  const [open, setOpen] = useState(false);

  if (categories.length === 0) {
    return null;
  }

  const resultLabel = resultCount === 1 ? 'PLACE' : 'PLACES';

  return (
    <>
      <button
        aria-label="Open search filters"
        className="search-filter-trigger"
        onClick={() => setOpen(true)}
        type="button"
      >
        <SlidersHorizontal aria-hidden="true" />
      </button>
      {open ? (
        <div
          className="filter-overlay"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <section
            aria-labelledby="filter-heading"
            aria-modal="true"
            className="filter-sheet"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="sheet-handle" />
            <header className="filter-header">
              <h2 id="filter-heading">Search filters</h2>
              <button
                aria-label="Close filters"
                onClick={() => setOpen(false)}
                type="button"
              >
                <X />
              </button>
            </header>

            <fieldset className="filter-group">
              <legend>Category</legend>
              <div className="filter-options">
                <button
                  aria-pressed={selectedCategory === ''}
                  className={`filter-chip${selectedCategory === '' ? ' selected' : ''}`}
                  onClick={() => onSelectCategory('')}
                  type="button"
                >
                  {selectedCategory === '' ? (
                    <Check aria-hidden="true" />
                  ) : null}
                  All places
                </button>
                {categories.map((category) => {
                  const selected = selectedCategory === category.name;

                  return (
                    <button
                      aria-pressed={selected}
                      className={`filter-chip${selected ? ' selected' : ''}`}
                      key={category.name}
                      onClick={() => onSelectCategory(category.name)}
                      type="button"
                    >
                      {selected ? <Check aria-hidden="true" /> : null}
                      {category.name} ({category.count})
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="filter-actions">
              <button
                className="filter-apply"
                onClick={() => setOpen(false)}
                type="button"
              >
                SHOW {resultCount} {resultLabel}
              </button>
              <button
                className="filter-reset"
                onClick={() => onSelectCategory('')}
                type="button"
              >
                RESET FILTERS
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
