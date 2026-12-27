import { useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import {
  BRAND_ASSETS,
  COMPANY_METRICS,
  DIVISIONS,
  HOME_PROOF_HIGHLIGHTS,
  PRODUCTS,
} from '../data/catalog';
import type { NavigationContext } from '../hooks/useRouter';
import type { Product, RouteId } from '../types/nexora';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';

interface HomePageProps {
  savedIds: string[];
  compareIds: string[];
  onNavigate: (route: RouteId, context?: NavigationContext) => void;
  onInspectProduct: (product: Product) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
}

export function HomePage({
  savedIds,
  compareIds,
  onNavigate,
  onInspectProduct,
  onToggleSave,
  onToggleCompare,
}: HomePageProps) {
  const [quickSearch, setQuickSearch] = useState('');
  const featuredProducts = PRODUCTS.filter((product) => product.featured);

  const handleQuickSearch = (event: FormEvent) => {
    event.preventDefault();
    onNavigate('products', quickSearch.trim() ? { search: quickSearch.trim() } : {});
  };

  return (
    <div className="animate-view-in">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#08080A] border-b border-[rgba(212,216,224,0.1)]">
        <div className="relative max-w-[1280px] mx-auto px-5 md:px-8 pt-16 pb-20 md:pt-24 md:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-[13px] tracking-[0.06em] text-[#9196A1] mb-4">
                International Technology Group · Zurich · Tokyo · San Francisco
              </p>

              <h1 className="font-display text-[clamp(2.5rem,4.4vw,3.95rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#F4F5F7]">
                Technology <span className="silver-text-gradient">Beyond Limits.</span>
              </h1>

              <p className="mt-6 text-[16px] leading-[1.68] text-[#B8BDC7] max-w-[54ch]">
                NEXORA engineers precision platforms across artificial intelligence, executive
                productivity, creative production, and applied technical learning for organizations
                operating at global scale.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#F4F5F7] text-[#08080A] text-[14px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Explore Products</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-[14px] text-[#D4D8E0] hover:text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>About NEXORA</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:h-full min-h-[300px] lg:min-h-[400px] rounded-lg overflow-hidden border border-[rgba(212,216,224,0.14)] bg-[#0C0D10]">
                <SafeImage
                  src={BRAND_ASSETS.heroMonolith}
                  alt="Sculpted brushed silver titanium and matte obsidian architectural monolith representing NEXORA engineering"
                  fallbackTitle="NEXORA Architecture"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/60 via-transparent to-transparent" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-Column Metric Strip */}
      <section className="bg-[#0C0D10] border-b border-[rgba(212,216,224,0.09)]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[rgba(212,216,224,0.09)]">
            {COMPANY_METRICS.map((metric) => (
              <div key={metric.label} className="py-8 lg:px-8 first:lg:pl-0 last:lg:pr-0">
                <div className="font-display text-[32px] md:text-[36px] font-semibold tracking-tight text-[#F4F5F7] tabular-nums">
                  {metric.value}
                </div>
                <div className="mt-1.5 text-[13px] text-[#9196A1]">{metric.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Four Divisions — Asymmetric Bento Showcase */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div className="max-w-[600px]">
            <p className="text-[13px] text-[#9196A1] mb-3">Four Core Divisions</p>
            <h2 className="font-display text-[clamp(1.85rem,3vw,2.6rem)] font-semibold leading-[1.12] tracking-tight text-[#F4F5F7]">
              One unified architecture across every discipline of modern work.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-1.5 text-[14px] text-[#D4D8E0] hover:text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Browse all 12 platforms</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {DIVISIONS.map((division, idx) => {
            const isWide = idx === 0 || idx === 3;
            return (
              <button
                key={division.id}
                type="button"
                onClick={() => onNavigate(division.route)}
                className={`group relative overflow-hidden rounded-lg border border-[rgba(212,216,224,0.12)] hover:border-[rgba(212,216,224,0.28)] bg-[#111216] text-left transition-colors cursor-pointer min-h-[340px] md:min-h-[380px] flex flex-col justify-end ${
                  isWide ? 'lg:col-span-7' : 'lg:col-span-5'
                }`}
              >
                <SafeImage
                  src={division.image}
                  alt={division.name}
                  fallbackTitle={division.name}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/94 via-[#08080A]/52 to-[#08080A]/10" />

                <div className="relative z-10 p-7 md:p-8">
                  <div className="flex items-center gap-2 text-[12px] text-[#B8BDC7] mb-2">
                    <span className="font-mono tabular-nums">0{idx + 1}.</span>
                    <span>{division.shortName} Division</span>
                  </div>
                  <h3 className="font-display text-[26px] md:text-[30px] font-semibold tracking-tight text-[#F4F5F7]">
                    {division.name}
                  </h3>
                  <p className="mt-2.5 text-[14px] leading-[1.6] text-[#B8BDC7] max-w-[52ch]">
                    {division.summary}
                  </p>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#F4F5F7]">
                    <span>Explore {division.name}</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-5 md:px-8">
        <div className="h-px silver-rule" />
      </div>

      {/* Featured Platforms + Quick Catalog Search */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-28">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-12">
          <div className="max-w-[560px]">
            <p className="text-[13px] text-[#9196A1] mb-3">Flagship Releases</p>
            <h2 className="font-display text-[clamp(1.85rem,3vw,2.5rem)] font-semibold leading-[1.12] tracking-tight text-[#F4F5F7]">
              Featured platforms built for enterprise durability.
            </h2>
          </div>

          <form
            onSubmit={handleQuickSearch}
            className="flex items-center gap-2 w-full lg:w-[380px]"
            role="search"
          >
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-[#6D727C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={quickSearch}
                onChange={(event) => setQuickSearch(event.target.value)}
                placeholder="Search products or capabilities"
                aria-label="Search products or capabilities"
                className="w-full h-11 pl-10 pr-3.5 rounded-md bg-[#111216] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] placeholder:text-[#6D727C] focus:border-[#D4D8E0] transition-colors"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-4 rounded-md bg-[#1B1D24] border border-[rgba(212,216,224,0.16)] text-[13px] font-medium text-[#F4F5F7] hover:bg-[#F4F5F7] hover:text-[#08080A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isSaved={savedIds.includes(product.id)}
              isCompared={compareIds.includes(product.id)}
              onInspect={onInspectProduct}
              onToggleSave={onToggleSave}
              onToggleCompare={onToggleCompare}
              preferPhoto
            />
          ))}
        </div>
      </section>

      {/* Proof of Impact */}
      <section className="bg-[#0C0D10] border-y border-[rgba(212,216,224,0.09)]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-24">
          <div className="max-w-[560px] mb-12">
            <p className="text-[13px] text-[#9196A1] mb-3">Measured Outcomes</p>
            <h2 className="font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-semibold leading-[1.15] tracking-tight text-[#F4F5F7]">
              Selected deployments across global industry leaders.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {HOME_PROOF_HIGHLIGHTS.map((item) => (
              <div
                key={item.client}
                className="p-7 rounded-lg bg-[#111216] border border-[rgba(212,216,224,0.1)] flex flex-col"
              >
                <div className="text-[12px] text-[#9196A1]">
                  {item.client} · {item.division}
                </div>
                <div className="mt-4 font-display text-[28px] font-semibold tracking-tight text-[#F4F5F7] tabular-nums">
                  {item.metric}
                </div>
                <div className="mt-0.5 text-[12px] text-[#6D727C]">{item.timeframe}</div>
                <p className="mt-5 text-[14px] leading-[1.65] text-[#B8BDC7] flex-1">
                  {item.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-28">
        <div className="p-8 md:p-14 rounded-xl bg-[#111216] border border-[rgba(212,216,224,0.14)] flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-[600px]">
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.12] tracking-tight text-[#F4F5F7]">
              Schedule an architecture briefing with our regional engineering leads.
            </h2>
            <p className="mt-4 text-[15px] leading-[1.65] text-[#9196A1]">
              Whether deploying sovereign AI infrastructure or rolling out a unified workspace and
              learning stack, our teams prepare tailored evaluation plans.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#F4F5F7] text-[#08080A] text-[14px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Contact NEXORA</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
