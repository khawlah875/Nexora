import { useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { subscribeNewsletter } from '../services/inquiryService';
import type { RouteId } from '../types/nexora';

interface FooterProps {
  onNavigate: (route: RouteId) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [subscribedEmail, setSubscribedEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!trimmed || !emailPattern.test(trimmed)) {
      setError('Enter a valid work or personal email address.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const result = await subscribeNewsletter(trimmed);
      setSubscribedEmail(result.data.email);
      setEmail('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#0C0D10] border-t border-[rgba(212,216,224,0.1)]">
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-16 md:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8">
          <div className="lg:col-span-4">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="font-display text-[20px] font-semibold tracking-[0.22em] text-[#F4F5F7] hover:text-[#D4D8E0] transition-colors cursor-pointer"
            >
              NEXORA
            </button>
            <p className="mt-4 text-[14px] leading-[1.65] text-[#9196A1] max-w-[300px]">
              Technology Beyond Limits. International platforms engineered across artificial
              intelligence, productivity, creative craft, and applied learning.
            </p>
            <p className="mt-5 text-[12px] text-[#6D727C]">
              Zurich · London · San Francisco · Tokyo · Singapore
            </p>
          </div>

          <div className="lg:col-span-2 sm:col-span-4">
            <h3 className="text-[13px] font-semibold text-[#F4F5F7] mb-4">Divisions</h3>
            <ul className="space-y-2.5 text-[14px] text-[#9196A1]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('ai')}
                  className="hover:text-[#F4F5F7] transition-colors cursor-pointer"
                >
                  NEXORA AI
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('productivity')}
                  className="hover:text-[#F4F5F7] transition-colors cursor-pointer"
                >
                  NEXORA Productivity
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('creative')}
                  className="hover:text-[#F4F5F7] transition-colors cursor-pointer"
                >
                  NEXORA Creative
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('learning')}
                  className="hover:text-[#F4F5F7] transition-colors cursor-pointer"
                >
                  NEXORA Learning
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2 sm:col-span-4">
            <h3 className="text-[13px] font-semibold text-[#F4F5F7] mb-4">Company</h3>
            <ul className="space-y-2.5 text-[14px] text-[#9196A1]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-[#F4F5F7] transition-colors cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="hover:text-[#F4F5F7] transition-colors cursor-pointer"
                >
                  Explore Products
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-[#F4F5F7] transition-colors cursor-pointer"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-[#F4F5F7] transition-colors cursor-pointer"
                >
                  Contact
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-4">
            <h3 className="text-[13px] font-semibold text-[#F4F5F7] mb-3">
              Research Dispatch
            </h3>
            <p className="text-[13px] leading-[1.6] text-[#9196A1] mb-4">
              Quarterly notes on product releases, architectural research, and global briefings.
            </p>

            {subscribedEmail ? (
              <div className="flex items-start gap-2.5 px-4 py-3 rounded-md bg-[#15171C] border border-[rgba(212,216,224,0.18)] text-[13px] text-[#F4F5F7]">
                <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#D4D8E0]" />
                <span>Subscribed {subscribedEmail} to quarterly NEXORA dispatches.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} noValidate className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (error) setError('');
                    }}
                    placeholder="name@company.com"
                    aria-label="Email address for Research Dispatch"
                    className="flex-1 min-w-0 h-10 px-3.5 rounded-md bg-[#111216] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] placeholder:text-[#6D727C] focus:border-[#D4D8E0] transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-md bg-[#F4F5F7] text-[#08080A] text-[13px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <span>Join</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {error && <p className="text-[12px] text-[#D4D8E0]">{error}</p>}
              </form>
            )}
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-[rgba(212,216,224,0.08)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px] text-[#6D727C]">
          <span>© {new Date().getFullYear()} NEXORA Technologies AG. All rights reserved.</span>
          <div className="flex items-center gap-6">
            <span>ISO 27001 · ISO 42001 · SOC 2 Type II</span>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="hover:text-[#D4D8E0] transition-colors cursor-pointer"
            >
              Security & Inquiries
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
