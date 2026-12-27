import { useEffect, useState, type FormEvent } from 'react';
import { Check, Crown, LifeBuoy, Save, Send, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import {
  fetchHealthStatus,
  listMySupportTickets,
  submitSupportTicket,
} from '../lib/platformApi';
import type { AppRoute, HealthStatus, SupportTicketRecord } from '../types/platform';

interface ProfilePageProps {
  onNavigate: (route: AppRoute) => void;
}

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, profile, isVerified, updateProfileInfo } = useAuth();
  const { config, me } = usePlatform();
  const [displayName, setDisplayName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [preferredModel, setPreferredModel] = useState(profile?.preferredModel ?? 'gemini-helium');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [health, setHealth] = useState<HealthStatus | null>(null);

  // Support request state
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [tktSubject, setTktSubject] = useState('');
  const [tktCategory, setTktCategory] = useState<SupportTicketRecord['category']>('technical');
  const [tktMessage, setTktMessage] = useState('');
  const [tktBusy, setTktBusy] = useState(false);
  const [tktNotice, setTktNotice] = useState('');

  useEffect(() => {
    setDisplayName(profile?.displayName ?? user?.displayName ?? '');
    setPreferredModel(profile?.preferredModel ?? 'gemini-helium');
  }, [profile, user]);

  useEffect(() => {
    void fetchHealthStatus().then(setHealth).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      try {
        const idToken = await user.getIdToken();
        const list = await listMySupportTickets(idToken);
        setTickets(list);
      } catch {
        // Ignore transient load error
      }
    })();
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-[540px] mx-auto px-5 py-20 text-center">
        <h2 className="font-display text-[24px] font-bold text-[#0B1220]">Sign in to view profile</h2>
        <p className="mt-2 text-[14px] text-[#64748B]">
          Manage your account preferences, default AI model, and subscription settings.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="mt-6 px-5 py-2.5 rounded-lg bg-[#2563EB] text-white text-[14px] font-semibold cursor-pointer"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSavedNotice('');
    try {
      await updateProfileInfo({ displayName, preferredModel });
      setSavedNotice('Profile preferences updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitTicket = async (event: FormEvent) => {
    event.preventDefault();
    setTktBusy(true);
    setTktNotice('');
    try {
      const idToken = await user.getIdToken();
      const created = await submitSupportTicket(
        { subject: tktSubject.trim(), category: tktCategory, message: tktMessage.trim() },
        idToken
      );
      setTickets((prev) => [created, ...prev]);
      setTktSubject('');
      setTktMessage('');
      setTktNotice('Support request submitted to platform administration.');
    } catch (err) {
      setTktNotice(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setTktBusy(false);
    }
  };

  return (
    <div className="max-w-[820px] mx-auto px-5 sm:px-8 py-8 space-y-8 animate-nexora-in">
      {/* Executive Identity Card for verified Founder & CEO */}
      {me?.isFounderCeo && (
        <div className="bg-[#0B1220] text-white rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#1E3A8A] border border-[#3B82F6]/40 flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6 text-[#93C5FD]" />
            </div>
            <div>
              <div className="text-[12px] font-semibold text-[#93C5FD]">
                {me.founderTitle} of NEXORA
              </div>
              <h2 className="font-display text-[22px] font-bold">
                {profile?.displayName || user.displayName || 'Executive Account'}
              </h2>
              <p className="text-[13px] text-[#CBD5E1] mt-0.5 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>Permanent administrative access independent of billing status</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ceo')}
            className="px-4 py-2.5 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0B1220] text-[13px] font-semibold cursor-pointer shrink-0"
          >
            Open CEO Control Center
          </button>
        </div>
      )}

      {/* Initial Founder setup shortcut if platform is not yet claimed */}
      {!me?.isFounderCeo && config && !config.founderConfigured && isVerified && (
        <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
              Founder & CEO Account Setup
            </h3>
            <p className="text-[13px] text-[#334155] mt-0.5">
              Initialize your permanent Founder & CEO role with a private server-hashed passphrase.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ceo')}
            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold cursor-pointer shrink-0"
          >
            Configure Founder Account
          </button>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-5"
      >
        <div>
          <h2 className="font-display text-[20px] font-bold text-[#0B1220]">Account Profile</h2>
          <p className="text-[13px] text-[#64748B] mt-0.5">
            {user.email} · {isVerified ? 'Email verified' : 'Verification pending'} ·{' '}
            {me?.isFounderCeo
              ? 'Founder & CEO'
              : me?.effectivePlan === 'pro'
                ? 'Pro Plan'
                : 'Free Plan'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-medium text-[#334155] mb-1.5">
              Display name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[14px]"
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#334155] mb-1.5">
              Preferred AI model
            </label>
            <select
              value={preferredModel}
              onChange={(event) => setPreferredModel(event.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[14px] bg-white"
            >
              <option value="gemini-helium">Gemini Helium (Primary)</option>
              <option value="gemini-3.5-flash-lite">Gemini Flash Lite (Fast)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-2">
          {savedNotice ? (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-[#2563EB]">
              <Check className="w-4 h-4" />
              <span>{savedNotice}</span>
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>

      {/* Live Daily Usage & Plan Summary */}
      {me && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
              Usage & Plan Allowances
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-[13px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Manage Plan
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
            <div className="p-4 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
              <div className="text-[12px] text-[#64748B]">AI Chat Today</div>
              <div className="font-display text-[20px] font-bold text-[#0B1220] mt-0.5">
                {me.usageToday.aiChat} / {me.isFounderCeo ? '∞' : me.limits.aiChatDailyLimit}
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
              <div className="text-[12px] text-[#64748B]">Builder Generations</div>
              <div className="font-display text-[20px] font-bold text-[#0B1220] mt-0.5">
                {me.usageToday.basicBuilder} / {me.isFounderCeo ? '∞' : me.limits.basicBuilderDailyLimit}
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
              <div className="text-[12px] text-[#64748B]">Website Scans</div>
              <div className="font-display text-[20px] font-bold text-[#0B1220] mt-0.5">
                {me.usageToday.websiteScan} / {me.isFounderCeo ? '∞' : me.limits.websiteScanDailyLimit}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Support Request Form & Own Tickets */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <LifeBuoy className="w-4 h-4 text-[#2563EB]" />
          <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
            Support Requests
          </h3>
        </div>
        <form onSubmit={handleSubmitTicket} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              minLength={3}
              value={tktSubject}
              onChange={(e) => setTktSubject(e.target.value)}
              placeholder="Subject"
              className="sm:col-span-2 h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px]"
            />
            <select
              value={tktCategory}
              onChange={(e) => setTktCategory(e.target.value as SupportTicketRecord['category'])}
              className="h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px] bg-white"
            >
              <option value="technical">Technical</option>
              <option value="billing">Billing</option>
              <option value="account">Account</option>
              <option value="feature">Feature Request</option>
              <option value="other">Other</option>
            </select>
          </div>
          <textarea
            required
            minLength={8}
            rows={3}
            value={tktMessage}
            onChange={(e) => setTktMessage(e.target.value)}
            placeholder="Describe how we can help..."
            className="w-full p-3 rounded-lg border border-[#CBD5E1] text-[13.5px]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] text-[#2563EB]">{tktNotice}</span>
            <button
              type="submit"
              disabled={tktBusy}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{tktBusy ? 'Submitting...' : 'Submit Request'}</span>
            </button>
          </div>
        </form>

        {tickets.length > 0 && (
          <div className="divide-y divide-[#EEF2F8] pt-2 border-t border-[#E2E8F2]">
            {tickets.map((t) => (
              <div key={t.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-[#0B1220]">{t.subject}</span>
                  <span className="text-[12px] text-[#475569] capitalize">
                    {t.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-[12.5px] text-[#475569]">{t.message}</p>
                {t.adminReply && (
                  <p className="text-[12.5px] text-[#1D4ED8] mt-1">
                    <strong>Admin reply:</strong> {t.adminReply}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Honest Integration Readiness Overview */}
      <div className="bg-[#F6F8FC] border border-[#E2E8F2] rounded-xl p-6">
        <h3 className="font-display text-[17px] font-semibold text-[#0B1220] mb-4">
          Connected Services & Setup Status
        </h3>
        <ul className="divide-y divide-[#E2E8F2] text-[13.5px]">
          <li className="py-3 flex items-center justify-between">
            <span className="text-[#0B1220]">Firebase Auth & Cloud Firestore</span>
            <span className="font-mono text-[12px] text-[#2563EB]">Connected</span>
          </li>
          <li className="py-3 flex items-center justify-between">
            <span className="text-[#0B1220]">Gemini Server-Side AI Engine</span>
            <span className="font-mono text-[12px] text-[#334155]">
              {health?.geminiConfigured ? 'Configured' : 'Needs GEMINI_API_KEY'}
            </span>
          </li>
          <li className="py-3 flex items-center justify-between">
            <span className="text-[#0B1220]">Stripe (Cards & International)</span>
            <span className="font-mono text-[12px] text-[#64748B]">
              {health?.payments.card ? 'Configured' : 'Needs STRIPE_SECRET_KEY'}
            </span>
          </li>
          <li className="py-3 flex items-center justify-between">
            <span className="text-[#0B1220]">JazzCash Merchant Gateway</span>
            <span className="font-mono text-[12px] text-[#64748B]">
              {health?.payments.jazzcash ? 'Configured' : 'Needs merchant credentials'}
            </span>
          </li>
          <li className="py-3 flex items-center justify-between">
            <span className="text-[#0B1220]">Easypaisa Merchant Gateway</span>
            <span className="font-mono text-[12px] text-[#64748B]">
              {health?.payments.easypaisa ? 'Configured' : 'Needs store credentials'}
            </span>
          </li>
        </ul>
      </div>

      {/* Shortcut to full Settings & Personalization Center */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
            Settings & Personalization Center
          </h3>
          <p className="text-[13px] text-[#64748B] mt-0.5">
            Customize logo & branding, typography, theme, layout, language, accessibility, password,
            and tracked device sessions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold cursor-pointer shrink-0"
        >
          Open Settings Center
        </button>
      </div>
    </div>
  );
}
