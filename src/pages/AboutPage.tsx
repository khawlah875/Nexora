import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  BRAND_ASSETS,
  COMPANY_METRICS,
  COMPANY_PRINCIPLES,
  GLOBAL_OFFICES,
  LEADERSHIP_TEAM,
} from '../data/catalog';
import type { GlobalOffice, RouteId } from '../types/nexora';
import { SafeImage } from '../components/SafeImage';

interface AboutPageProps {
  onNavigate: (route: RouteId) => void;
}

const REGIONS: Array<'All' | GlobalOffice['region']> = [
  'All',
  'Europe',
  'Asia-Pacific',
  'North America',
];

function formatOfficeTime(timeZone: string, now: Date): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(now);
  } catch {
    return '--:--';
  }
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  const [region, setRegion] = useState<'All' | GlobalOffice['region']>('All');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const visibleOffices =
    region === 'All'
      ? GLOBAL_OFFICES
      : GLOBAL_OFFICES.filter((office) => office.region === region);

  return (
    <div className="animate-view-in">
      {/* Manifesto Hero */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 pt-16 pb-16 md:pt-24 md:pb-20">
        <div className="max-w-[780px]">
          <p className="text-[13px] text-[#9196A1] mb-4">About NEXORA</p>
          <h1 className="font-display text-[clamp(2.2rem,4vw,3.45rem)] font-semibold leading-[1.08] tracking-tight text-[#F4F5F7]">
            Independent engineering across borders, built to endure.
          </h1>
          <p className="mt-6 text-[16px] leading-[1.7] text-[#B8BDC7] max-w-[65ch]">
            Founded in Zurich, NEXORA unites research scientists, systems engineers, industrial
            designers, and educators across five international studios. We build calm, sovereign
            technology platforms that respect human attention and institutional longevity.
          </p>
        </div>

        <div className="mt-12 relative aspect-[16/9] max-h-[540px] w-full rounded-xl overflow-hidden border border-[rgba(212,216,224,0.14)] bg-[#0C0D10]">
          <SafeImage
            src={BRAND_ASSETS.aboutHq}
            alt="NEXORA international headquarters facade in dark structural steel and smoked silver glass"
            fallbackTitle="NEXORA Headquarters"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/75 via-transparent to-transparent" />
          <p className="absolute bottom-5 left-6 text-[12px] text-[#D4D8E0]">
            NEXORA Global Headquarters — Zurich, Switzerland
          </p>
        </div>
      </section>

      {/* Metrics */}
      <section className="bg-[#0C0D10] border-y border-[rgba(212,216,224,0.09)]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[rgba(212,216,224,0.09)]">
            {COMPANY_METRICS.map((metric) => (
              <div key={metric.label} className="py-8 lg:px-8 first:lg:pl-0 last:lg:pr-0">
                <div className="font-display text-[32px] font-semibold text-[#F4F5F7] tabular-nums">
                  {metric.value}
                </div>
                <div className="mt-1 text-[13px] text-[#9196A1]">{metric.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Principles */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-24">
        <div className="max-w-[560px] mb-12">
          <p className="text-[13px] text-[#9196A1] mb-3">Operating Philosophy</p>
          <h2 className="font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-semibold leading-[1.15] tracking-tight text-[#F4F5F7]">
            Four principles guiding every architectural decision.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {COMPANY_PRINCIPLES.map((principle) => (
            <div
              key={principle.index}
              className="p-8 rounded-lg bg-[#111216] border border-[rgba(212,216,224,0.1)]"
            >
              <span className="font-mono text-[13px] text-[#6D727C] tabular-nums">
                {principle.index}
              </span>
              <h3 className="mt-3 font-display text-[21px] font-semibold text-[#F4F5F7]">
                {principle.title}
              </h3>
              <p className="mt-3 text-[14px] leading-[1.68] text-[#9196A1]">
                {principle.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Leadership */}
      <section className="bg-[#0C0D10] border-y border-[rgba(212,216,224,0.09)]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-24">
          <div className="max-w-[560px] mb-12">
            <p className="text-[13px] text-[#9196A1] mb-3">Leadership</p>
            <h2 className="font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-semibold leading-[1.15] tracking-tight text-[#F4F5F7]">
              Experienced builders across research, design, and operations.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {LEADERSHIP_TEAM.map((leader) => (
              <div
                key={leader.name}
                className="p-7 rounded-lg bg-[#111216] border border-[rgba(212,216,224,0.1)] flex flex-col"
              >
                <div className="w-12 h-12 rounded-md bg-[#1B1D24] border border-[rgba(212,216,224,0.18)] flex items-center justify-center font-display text-[15px] font-semibold tracking-wider text-[#F4F5F7]">
                  {leader.monogram}
                </div>
                <h3 className="mt-5 font-display text-[19px] font-semibold text-[#F4F5F7]">
                  {leader.name}
                </h3>
                <p className="mt-1 text-[13px] text-[#D4D8E0]">
                  {leader.role} · {leader.location}
                </p>
                <p className="mt-4 text-[14px] leading-[1.62] text-[#9196A1] flex-1">
                  {leader.bio}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Global Presence with live regional clock */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-20 md:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-[13px] text-[#9196A1] mb-3">International Presence</p>
            <h2 className="font-display text-[clamp(1.75rem,2.8vw,2.35rem)] font-semibold leading-[1.15] tracking-tight text-[#F4F5F7]">
              Five regional studios operating across time zones.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#111216] border border-[rgba(212,216,224,0.12)]">
            {REGIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setRegion(item)}
                className={`px-3.5 py-2 rounded-md text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  region === item
                    ? 'bg-[#F4F5F7] text-[#08080A] font-medium'
                    : 'text-[#9196A1] hover:text-[#F4F5F7]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[rgba(212,216,224,0.1)] border-y border-[rgba(212,216,224,0.1)]">
          {visibleOffices.map((office) => (
            <div
              key={office.id}
              className="py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-baseline"
            >
              <div className="lg:col-span-3">
                <h3 className="font-display text-[20px] font-semibold text-[#F4F5F7]">
                  {office.city}
                </h3>
                <p className="text-[13px] text-[#9196A1]">{office.country}</p>
              </div>
              <div className="lg:col-span-4 text-[14px] text-[#B8BDC7]">
                <div>{office.role}</div>
                <div className="mt-1 text-[13px] text-[#6D727C]">{office.address}</div>
              </div>
              <div className="lg:col-span-3 text-[13px] text-[#9196A1]">
                {office.focusAreas.join(' · ')}
              </div>
              <div className="lg:col-span-2 lg:text-right font-mono text-[14px] text-[#D4D8E0] tabular-nums">
                {formatOfficeTime(office.timeZone, now)} local
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 flex justify-start">
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#F4F5F7] text-[#08080A] text-[14px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Reach a Regional Office</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
