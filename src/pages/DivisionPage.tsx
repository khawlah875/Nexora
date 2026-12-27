import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { DIVISIONS } from '../data/catalog';
import type { NavigationContext } from '../hooks/useRouter';
import { getDivisionById, getProductsByDivision } from '../services/productService';
import type { DivisionId, Product, RouteId } from '../types/nexora';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';

interface DivisionPageProps {
  divisionId: DivisionId;
  savedIds: string[];
  compareIds: string[];
  onNavigate: (route: RouteId, context?: NavigationContext) => void;
  onInspectProduct: (product: Product) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
}

export function DivisionPage({
  divisionId,
  savedIds,
  compareIds,
  onNavigate,
  onInspectProduct,
  onToggleSave,
  onToggleCompare,
}: DivisionPageProps) {
  const division = getDivisionById(divisionId);
  const products = getProductsByDivision(divisionId);
  const siblingDivisions = DIVISIONS.filter((item) => item.id !== divisionId);
  const [activeTabId, setActiveTabId] = useState(division.interactiveTabs[0].id);

  useEffect(() => {
    setActiveTabId(division.interactiveTabs[0].id);
  }, [divisionId, division.interactiveTabs]);

  const activeTab =
    division.interactiveTabs.find((tab) => tab.id === activeTabId) ?? division.interactiveTabs[0];

  return (
    <div className="animate-view-in">
      {/* Division Hero */}
      <section className="bg-[#08080A] border-b border-[rgba(212,216,224,0.1)]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-16 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-[13px] text-[#9196A1] mb-4">{division.name}</p>
              <h1 className="font-display text-[clamp(2.1rem,3.8vw,3.3rem)] font-semibold leading-[1.08] tracking-tight text-[#F4F5F7]">
                {division.headline}
              </h1>
              <p className="mt-5 text-[16px] leading-[1.68] text-[#B8BDC7] max-w-[54ch]">
                {division.subheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('contact', { division: division.id })}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#F4F5F7] text-[#08080A] text-[14px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Discuss {division.shortName} Deployment</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('products', { division: division.id })}
                  className="inline-flex items-center gap-1.5 px-3 py-3 text-[14px] text-[#D4D8E0] hover:text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Filter in Catalog</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col">
              <div className="relative flex-1 min-h-[280px] aspect-[4/3] lg:aspect-auto rounded-lg overflow-hidden border border-[rgba(212,216,224,0.14)] bg-[#0C0D10]">
                <SafeImage
                  src={division.image}
                  alt={division.name}
                  fallbackTitle={division.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/75 via-transparent to-transparent" />
                <p className="absolute bottom-4 left-5 right-5 text-[12px] text-[#D4D8E0]">
                  {division.heroCaption}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="bg-[#0C0D10] border-b border-[rgba(212,216,224,0.09)]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[rgba(212,216,224,0.09)]">
            {division.keyMetrics.map((metric) => (
              <div key={metric.label} className="py-7 lg:px-8 first:lg:pl-0 last:lg:pr-0">
                <div className="font-mono text-[24px] md:text-[28px] font-medium text-[#F4F5F7] tabular-nums">
                  {metric.value}
                </div>
                <div className="mt-1 text-[13px] text-[#9196A1]">{metric.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-24">
        <div className="max-w-[560px] mb-12">
          <p className="text-[13px] text-[#9196A1] mb-3">Core Capabilities</p>
          <h2 className="font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-semibold leading-[1.15] tracking-tight text-[#F4F5F7]">
            Built around measurable operational standards.
          </h2>
        </div>

        <div className="divide-y divide-[rgba(212,216,224,0.1)] border-y border-[rgba(212,216,224,0.1)]">
          {division.capabilities.map((cap) => (
            <div
              key={cap.index}
              className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start"
            >
              <div className="lg:col-span-4 flex items-baseline gap-4">
                <span className="font-mono text-[13px] text-[#6D727C] tabular-nums">
                  {cap.index}
                </span>
                <h3 className="font-display text-[20px] font-semibold text-[#F4F5F7]">
                  {cap.title}
                </h3>
              </div>
              <p className="lg:col-span-5 text-[14px] leading-[1.68] text-[#B8BDC7]">
                {cap.description}
              </p>
              <p className="lg:col-span-3 text-[13px] leading-[1.6] text-[#9196A1]">
                {cap.outcome}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Division Architecture / Scenario / Curriculum Explorer */}
      <section className="bg-[#0C0D10] border-y border-[rgba(212,216,224,0.09)]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-24">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-[580px]">
              <h2 className="font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-semibold leading-[1.15] tracking-tight text-[#F4F5F7]">
                {division.interactiveSectionTitle}
              </h2>
              <p className="mt-3 text-[14px] leading-[1.65] text-[#9196A1]">
                {division.interactiveSectionSubtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label={division.interactiveSectionTitle}
              className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#111216] border border-[rgba(212,216,224,0.12)]"
            >
              {division.interactiveTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={tab.id === activeTab.id}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`px-3.5 py-2 rounded-md text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    tab.id === activeTab.id
                      ? 'bg-[#F4F5F7] text-[#08080A] font-medium'
                      : 'text-[#9196A1] hover:text-[#F4F5F7]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div
            role="tabpanel"
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-7 md:p-10 rounded-lg bg-[#111216] border border-[rgba(212,216,224,0.12)]"
          >
            <div className="lg:col-span-7">
              <h3 className="font-display text-[24px] font-semibold tracking-tight text-[#F4F5F7]">
                {activeTab.title}
              </h3>
              <p className="mt-3 text-[15px] leading-[1.68] text-[#B8BDC7]">
                {activeTab.summary}
              </p>
              <ul className="mt-6 space-y-3 text-[14px] text-[#9196A1]">
                {activeTab.highlights.map((line) => (
                  <li key={line} className="flex items-start gap-3">
                    <span className="text-[#6D727C] select-none">—</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-center lg:border-l lg:border-[rgba(212,216,224,0.1)] lg:pl-8">
              <dl className="divide-y divide-[rgba(212,216,224,0.1)]">
                {activeTab.metrics.map((metric) => (
                  <div
                    key={metric.label}
                    className="py-4 first:pt-0 last:pb-0 flex items-baseline justify-between gap-4"
                  >
                    <dt className="text-[13px] text-[#9196A1]">{metric.label}</dt>
                    <dd className="font-mono text-[18px] font-medium text-[#F4F5F7] tabular-nums text-right">
                      {metric.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Division Products */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[13px] text-[#9196A1] mb-2">Product Suite</p>
            <h2 className="font-display text-[28px] md:text-[32px] font-semibold tracking-tight text-[#F4F5F7]">
              {division.name} Platforms
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('products', { division: division.id })}
            className="inline-flex items-center gap-1.5 text-[14px] text-[#D4D8E0] hover:text-[#F4F5F7] cursor-pointer whitespace-nowrap"
          >
            <span>Open in full catalog</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {products.map((product) => (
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
      </section>

      {/* Sibling Division Switcher */}
      <section className="border-t border-[rgba(212,216,224,0.09)] bg-[#0C0D10]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-16">
          <p className="text-[13px] text-[#9196A1] mb-6">Explore Other Divisions</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {siblingDivisions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.route)}
                className="group p-6 rounded-lg bg-[#111216] border border-[rgba(212,216,224,0.1)] hover:border-[rgba(212,216,224,0.28)] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[18px] font-semibold text-[#F4F5F7]">
                    {item.name}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#9196A1] group-hover:text-[#F4F5F7] transition-colors" />
                </div>
                <p className="mt-2 text-[13px] leading-[1.55] text-[#9196A1]">{item.summary}</p>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
