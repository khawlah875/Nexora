import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { DIVISIONS } from '../data/catalog';
import type { RouteId } from '../types/nexora';

interface NavbarProps {
  currentRoute: RouteId;
  onNavigate: (route: RouteId) => void;
}

const DIVISION_ROUTES: RouteId[] = ['ai', 'productivity', 'creative', 'learning'];

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const [divisionsOpen, setDivisionsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDivisionsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDivisionsOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleGo = (route: RouteId) => {
    setDivisionsOpen(false);
    setMobileOpen(false);
    onNavigate(route);
  };

  const isDivisionActive = DIVISION_ROUTES.includes(currentRoute);

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors duration-200 ${
        scrolled || mobileOpen
          ? 'bg-[#08080A]/92 backdrop-blur-md border-b border-[rgba(212,216,224,0.12)]'
          : 'bg-[#08080A]/75 backdrop-blur-sm border-b border-[rgba(212,216,224,0.06)]'
      }`}
    >
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 h-[68px] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleGo('home')}
          className="font-display text-[19px] font-semibold tracking-[0.22em] text-[#F4F5F7] hover:text-[#D4D8E0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          NEXORA
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          <button
            type="button"
            onClick={() => handleGo('home')}
            className={`text-[14px] whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer border-b ${
              currentRoute === 'home'
                ? 'text-[#F4F5F7] border-[#D4D8E0]'
                : 'text-[#9196A1] border-transparent hover:text-[#F4F5F7]'
            }`}
          >
            Home
          </button>

          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setDivisionsOpen((prev) => !prev)}
              aria-expanded={divisionsOpen}
              aria-haspopup="menu"
              className={`flex items-center gap-1.5 text-[14px] whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer border-b ${
                isDivisionActive || divisionsOpen
                  ? 'text-[#F4F5F7] border-[#D4D8E0]'
                  : 'text-[#9196A1] border-transparent hover:text-[#F4F5F7]'
              }`}
            >
              <span>Divisions</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  divisionsOpen ? 'rotate-180' : ''
                }`}
                strokeWidth={1.75}
              />
            </button>

            {divisionsOpen && (
              <div
                role="menu"
                className="absolute left-1/2 -translate-x-1/2 top-[calc(100%+14px)] w-[320px] bg-[#111216] border border-[rgba(212,216,224,0.16)] rounded-lg shadow-2xl p-2"
              >
                {DIVISIONS.map((division) => {
                  const active = currentRoute === division.route;
                  return (
                    <button
                      key={division.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleGo(division.route)}
                      className={`w-full text-left px-3.5 py-3 rounded-md transition-colors cursor-pointer ${
                        active ? 'bg-[#1B1D24]' : 'hover:bg-[#15171C]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-display text-[14px] font-medium text-[#F4F5F7] whitespace-nowrap">
                          {division.name}
                        </span>
                        <span className="text-[11px] font-mono text-[#9196A1] tabular-nums">
                          {division.shortName}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] leading-[1.45] text-[#9196A1]">
                        {division.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleGo('about')}
            className={`text-[14px] whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer border-b ${
              currentRoute === 'about'
                ? 'text-[#F4F5F7] border-[#D4D8E0]'
                : 'text-[#9196A1] border-transparent hover:text-[#F4F5F7]'
            }`}
          >
            About
          </button>

          <button
            type="button"
            onClick={() => handleGo('contact')}
            className={`text-[14px] whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer border-b ${
              currentRoute === 'contact'
                ? 'text-[#F4F5F7] border-[#D4D8E0]'
                : 'text-[#9196A1] border-transparent hover:text-[#F4F5F7]'
            }`}
          >
            Contact
          </button>
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleGo('products')}
            className={`hidden md:inline-flex items-center justify-center px-4 py-2 text-[13px] font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              currentRoute === 'products'
                ? 'bg-[#D4D8E0] text-[#08080A]'
                : 'bg-[#F4F5F7] text-[#08080A] hover:bg-[#D4D8E0]'
            }`}
          >
            Explore Products
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-[rgba(212,216,224,0.16)] text-[#F4F5F7] hover:bg-[#15171C] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile full-navigation panel */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[rgba(212,216,224,0.12)] bg-[#0C0D10] px-5 py-5">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => handleGo('home')}
              className={`text-left px-3 py-3 text-[15px] rounded-md cursor-pointer ${
                currentRoute === 'home'
                  ? 'bg-[#15171C] text-[#F4F5F7] font-medium'
                  : 'text-[#B8BDC7]'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleGo('products')}
              className={`text-left px-3 py-3 text-[15px] rounded-md cursor-pointer ${
                currentRoute === 'products'
                  ? 'bg-[#15171C] text-[#F4F5F7] font-medium'
                  : 'text-[#B8BDC7]'
              }`}
            >
              Explore Products
            </button>

            <div className="my-2 h-px bg-[rgba(212,216,224,0.1)]" />
            <div className="px-3 pt-1 pb-2 text-[12px] text-[#6D727C]">Divisions</div>
            {DIVISIONS.map((division) => (
              <button
                key={division.id}
                type="button"
                onClick={() => handleGo(division.route)}
                className={`text-left px-3 py-3 text-[15px] rounded-md cursor-pointer ${
                  currentRoute === division.route
                    ? 'bg-[#15171C] text-[#F4F5F7] font-medium'
                    : 'text-[#B8BDC7]'
                }`}
              >
                {division.name}
              </button>
            ))}

            <div className="my-2 h-px bg-[rgba(212,216,224,0.1)]" />
            <button
              type="button"
              onClick={() => handleGo('about')}
              className={`text-left px-3 py-3 text-[15px] rounded-md cursor-pointer ${
                currentRoute === 'about'
                  ? 'bg-[#15171C] text-[#F4F5F7] font-medium'
                  : 'text-[#B8BDC7]'
              }`}
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => handleGo('contact')}
              className={`text-left px-3 py-3 text-[15px] rounded-md cursor-pointer ${
                currentRoute === 'contact'
                  ? 'bg-[#15171C] text-[#F4F5F7] font-medium'
                  : 'text-[#B8BDC7]'
              }`}
            >
              Contact
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
