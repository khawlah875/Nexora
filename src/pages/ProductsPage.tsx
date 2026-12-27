import { useEffect, useMemo, useState } from 'react';
import { Bookmark, RotateCcw, Scale, Search, X } from 'lucide-react';
import { DIVISIONS } from '../data/catalog';
import { queryProductsSync } from '../services/productService';
import type { AudienceTier, DivisionId, Product } from '../types/nexora';
import { ProductCard } from '../components/ProductCard';

interface ProductsPageProps {
  initialDivision?: DivisionId;
  initialSearch?: string;
  savedIds: string[];
  compareIds: string[];
  onInspectProduct: (product: Product) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onOpenShortlist: () => void;
  onOpenCompare: () => void;
}

const AUDIENCE_OPTIONS: Array<AudienceTier | 'all'> = [
  'all',
  'Enterprise',
  'Teams',
  'Developers',
  'Individual',
];

export function ProductsPage({
  initialDivision,
  initialSearch,
  savedIds,
  compareIds,
  onInspectProduct,
  onToggleSave,
  onToggleCompare,
  onOpenShortlist,
  onOpenCompare,
}: ProductsPageProps) {
  const [search, setSearch] = useState(initialSearch ?? '');
  const [division, setDivision] = useState<DivisionId | 'all'>(initialDivision ?? 'all');
  const [audience, setAudience] = useState<AudienceTier | 'all'>('all');
  const [sort, setSort] = useState<'featured' | 'name-asc' | 'year-desc'>('featured');

  useEffect(() => {
    if (initialDivision) setDivision(initialDivision);
  }, [initialDivision]);

  useEffect(() => {
    if (initialSearch !== undefined) setSearch(initialSearch);
  }, [initialSearch]);

  const results = useMemo(
    () => queryProductsSync({ search, division, audience, sort }),
    [search, division, audience, sort]
  );

  const hasFilters = search.trim() !== '' || division !== 'all' || audience !== 'all' || sort !== 'featured';

  const resetFilters = () => {
    setSearch('');
    setDivision('all');
    setAudience('all');
    setSort('featured');
  };

  return (
    <div className="animate-view-in max-w-[1280px] mx-auto px-5 md:px-8 py-14 md:py-20">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-[rgba(212,216,224,0.1)]">
        <div className="max-w-[660px]">
          <p className="text-[13px] text-[#9196A1] mb-3">Platform Catalog</p>
          <h1 className="font-display text-[clamp(2.1rem,3.6vw,3.15rem)] font-semibold leading-[1.08] tracking-tight text-[#F4F5F7]">
            Explore Products
          </h1>
          <p className="mt-4 text-[15px] leading-[1.65] text-[#9196A1]">
            Search, filter, and compare all twelve NEXORA platforms across AI, Productivity,
            Creative, and Learning. Save items to your shortlist to build an evaluation brief.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCompare}
            disabled={compareIds.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[rgba(212,216,224,0.18)] text-[13px] text-[#F4F5F7] hover:bg-[#15171C] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Scale className="w-4 h-4" />
            <span className="tabular-nums">Compare ({compareIds.length})</span>
          </button>

          <button
            type="button"
            onClick={onOpenShortlist}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#1B1D24] border border-[rgba(212,216,224,0.18)] text-[13px] font-medium text-[#F4F5F7] hover:bg-[#F4F5F7] hover:text-[#08080A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bookmark className="w-4 h-4" />
            <span className="tabular-nums">Shortlist ({savedIds.length})</span>
          </button>
        </div>
      </div>

      {/* Interactive Search & Filters */}
      <div className="py-8 space-y-5 border-b border-[rgba(212,216,224,0.08)]">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#6D727C] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by product name, capability, deployment, or code..."
              aria-label="Search NEXORA products"
              className="w-full h-11 pl-11 pr-10 rounded-md bg-[#111216] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] placeholder:text-[#6D727C] focus:border-[#D4D8E0] transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#9196A1] hover:text-[#F4F5F7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
            <select
              value={audience}
              onChange={(event) => setAudience(event.target.value as AudienceTier | 'all')}
              aria-label="Filter by audience"
              className="h-11 px-3.5 rounded-md bg-[#111216] border border-[rgba(212,216,224,0.16)] text-[13px] text-[#F4F5F7] focus:border-[#D4D8E0] cursor-pointer"
            >
              {AUDIENCE_OPTIONS.map((option) => (
                <option key={option} value={option} className="bg-[#111216] text-[#F4F5F7]">
                  {option === 'all' ? 'All Audiences' : option}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as 'featured' | 'name-asc' | 'year-desc')}
              aria-label="Sort products"
              className="h-11 px-3.5 rounded-md bg-[#111216] border border-[rgba(212,216,224,0.16)] text-[13px] text-[#F4F5F7] focus:border-[#D4D8E0] cursor-pointer"
            >
              <option value="featured" className="bg-[#111216] text-[#F4F5F7]">
                Sort: Featured
              </option>
              <option value="name-asc" className="bg-[#111216] text-[#F4F5F7]">
                Sort: Name A–Z
              </option>
              <option value="year-desc" className="bg-[#111216] text-[#F4F5F7]">
                Sort: Release Year
              </option>
            </select>
          </div>
        </div>

        {/* Category Filter Segmented Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#111216] border border-[rgba(212,216,224,0.1)]">
            <button
              type="button"
              onClick={() => setDivision('all')}
              className={`px-3.5 py-2 rounded-md text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                division === 'all'
                  ? 'bg-[#F4F5F7] text-[#08080A] font-medium'
                  : 'text-[#9196A1] hover:text-[#F4F5F7]'
              }`}
            >
              All Divisions
            </button>
            {DIVISIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDivision(item.id)}
                className={`px-3.5 py-2 rounded-md text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  division === item.id
                    ? 'bg-[#F4F5F7] text-[#08080A] font-medium'
                    : 'text-[#9196A1] hover:text-[#F4F5F7]'
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-[13px] text-[#9196A1]">
            <span className="tabular-nums">
              Showing {results.length} {results.length === 1 ? 'platform' : 'platforms'}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-[#D4D8E0] hover:text-[#F4F5F7] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <div className="pt-10">
        {results.length === 0 ? (
          <div className="py-20 text-center rounded-lg border border-[rgba(212,216,224,0.1)] bg-[#111216]">
            <p className="font-display text-[20px] font-medium text-[#F4F5F7]">
              No matching platforms found
            </p>
            <p className="mt-2 text-[14px] text-[#9196A1]">
              Try adjusting your search keywords or clearing division and audience filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 px-5 py-2.5 rounded-md bg-[#F4F5F7] text-[#08080A] text-[13px] font-medium hover:bg-[#D4D8E0] transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {results.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isSaved={savedIds.includes(product.id)}
                isCompared={compareIds.includes(product.id)}
                onInspect={onInspectProduct}
                onToggleSave={onToggleSave}
                onToggleCompare={onToggleCompare}
              />
            ))}
          </div>
        )}
      </div>

      {/* Compact inline comparison bar when items selected */}
      {compareIds.length > 0 && (
        <div className="sticky bottom-4 mt-10 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-4 px-5 py-3 rounded-lg bg-[#15171C]/95 backdrop-blur-md border border-[rgba(212,216,224,0.24)] shadow-2xl">
            <span className="text-[13px] text-[#F4F5F7] tabular-nums whitespace-nowrap">
              {compareIds.length} of 3 selected for comparison
            </span>
            <button
              type="button"
              onClick={onOpenCompare}
              className="px-4 py-1.5 rounded-md bg-[#F4F5F7] text-[#08080A] text-[12px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Compare Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
