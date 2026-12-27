import { ArrowRight, Crown, Lock } from 'lucide-react';
import type { AppRoute } from '../types/platform';

interface ProUpgradePromptProps {
  featureName: string;
  description: string;
  onUpgrade?: () => void;
  onNavigate?: (route: AppRoute) => void;
  compact?: boolean;
}

export function ProUpgradePrompt({
  featureName,
  description,
  onUpgrade,
  onNavigate,
  compact = false,
}: ProUpgradePromptProps) {
  const handleClick = () => {
    if (onUpgrade) {
      onUpgrade();
    } else if (onNavigate) {
      onNavigate('billing');
    } else {
      window.location.hash = '#/billing';
    }
  };

  if (compact) {
    return (
      <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Lock className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-[13.5px] font-semibold text-[#0B1220]">
              {featureName} is included in NEXORA Pro
            </div>
            <p className="text-[12.5px] text-[#334155] mt-0.5">{description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>View Pro Plan</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[620px] mx-auto my-10 p-7 rounded-xl bg-white border border-[#E2E8F2] shadow-sm text-center space-y-4">
      <div className="w-12 h-12 mx-auto rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#2563EB]">
        <Crown className="w-6 h-6" />
      </div>
      <div className="space-y-1.5">
        <div className="text-[12px] font-medium text-[#2563EB]">NEXORA Pro Plan</div>
        <h3 className="font-display text-[22px] font-bold text-[#0B1220]">
          Unlock {featureName}
        </h3>
        <p className="text-[14px] text-[#475569] leading-relaxed max-w-[460px] mx-auto">
          {description}
        </p>
      </div>
      <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Upgrade to Pro</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
      <p className="text-[12px] text-[#64748B]">
        Basic AI chat, visual builders, and arcade games remain available on the Free plan.
      </p>
    </div>
  );
}
