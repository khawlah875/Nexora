import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Crown,
  DollarSign,
  KeyRound,
  LifeBuoy,
  Lock,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Shield,
  ShieldAlert,
  Sliders,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import {
  ceoCreateAnnouncement,
  ceoDeleteAnnouncement,
  ceoResolveSecurityAlert,
  ceoToggleAnnouncement,
  ceoUpdateFeature,
  ceoUpdatePlan,
  ceoUpdateSupportTicket,
  ceoUpdateSystemSettings,
  ceoUpdateUserAccess,
  claimFounderAccount,
  fetchCeoOverview,
  unlockCeoSession,
} from '../lib/platformApi';
import type {
  AppRoute,
  CeoOverviewData,
  PlanDefinition,
  SupportTicketStatus,
} from '../types/platform';

interface CeoControlCenterPageProps {
  onNavigate: (route: AppRoute) => void;
}

type CeoTab =
  | 'overview'
  | 'users'
  | 'plans'
  | 'features'
  | 'revenue'
  | 'announcements'
  | 'system'
  | 'security'
  | 'support';

const TABS: Array<{ id: CeoTab; label: string; icon: typeof BarChart3 }> = [
  { id: 'overview', label: 'Analytics', icon: BarChart3 },
  { id: 'users', label: 'Users & Roles', icon: Users },
  { id: 'plans', label: 'Plans & Limits', icon: Sliders },
  { id: 'features', label: 'Features', icon: Shield },
  { id: 'revenue', label: 'Revenue & Orders', icon: DollarSign },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'system', label: 'System Settings', icon: Settings },
  { id: 'security', label: 'Security & Audit', icon: ShieldAlert },
  { id: 'support', label: 'Support Requests', icon: LifeBuoy },
];

export function CeoControlCenterPage({ onNavigate }: CeoControlCenterPageProps) {
  const { user, isVerified } = useAuth();
  const {
    config,
    me,
    ceoSessionToken,
    setCeoSessionToken,
    clearCeoSession,
    refreshPlatform,
  } = usePlatform();

  const [tab, setTab] = useState<CeoTab>('overview');
  const [overview, setOverview] = useState<CeoOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Initial Founder Setup form
  const [setupName, setSetupName] = useState('');
  const [setupTitle, setSetupTitle] = useState('Founder & CEO');
  const [setupPassphrase, setSetupPassphrase] = useState('');
  const [setupSecret, setSetupSecret] = useState('');

  // Returning Founder Unlock form
  const [unlockPassphrase, setUnlockPassphrase] = useState('');

  // Search/filter state
  const [userSearch, setUserSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  // Plan editor draft state
  const [freeDraft, setFreeDraft] = useState<PlanDefinition | null>(null);
  const [proDraft, setProDraft] = useState<PlanDefinition | null>(null);

  // Announcement draft state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annTone, setAnnTone] = useState<'info' | 'success' | 'warning'>('info');

  // System settings draft state
  const [sysDraft, setSysDraft] = useState<CeoOverviewData['system'] | null>(null);

  // Ticket reply draft map
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  useEffect(() => {
    if (user?.displayName && !setupName) setSetupName(user.displayName);
  }, [user?.displayName, setupName]);

  const syncDraftsFromOverview = useCallback((data: CeoOverviewData) => {
    setOverview(data);
    setFreeDraft(structuredClone(data.plans.free));
    setProDraft(structuredClone(data.plans.pro));
    setSysDraft(structuredClone(data.system));
  }, []);

  const loadOverview = useCallback(async () => {
    if (!user || !ceoSessionToken) return;
    setLoading(true);
    setError('');
    try {
      const idToken = await user.getIdToken();
      const data = await fetchCeoOverview(idToken, ceoSessionToken);
      syncDraftsFromOverview(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load CEO overview.';
      setError(msg);
      if (/unlock|expired|locked/i.test(msg)) {
        setCeoSessionToken('');
      }
    } finally {
      setLoading(false);
    }
  }, [user, ceoSessionToken, setCeoSessionToken, syncDraftsFromOverview]);

  useEffect(() => {
    if (user && ceoSessionToken && !overview) {
      void loadOverview();
    }
  }, [user, ceoSessionToken, overview, loadOverview]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  // Require sign-in first
  if (!user) {
    return (
      <div className="max-w-[560px] mx-auto px-5 py-20 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-[#0B1220] text-white flex items-center justify-center">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="font-display text-[24px] font-bold text-[#0B1220]">
          Founder & CEO Control Center
        </h2>
        <p className="text-[14px] text-[#64748B]">
          Sign in with your verified account to initialize or unlock private platform administration.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="px-6 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  // Case 1: Founder & CEO not initialized yet -> One-time secure claim flow
  if (config && !config.founderConfigured) {
    const handleClaim = async (e: FormEvent) => {
      e.preventDefault();
      setError('');
      setLoading(true);
      try {
        const idToken = await user.getIdToken();
        const res = await claimFounderAccount(
          {
            displayName: setupName.trim(),
            title: setupTitle.trim() || 'Founder & CEO',
            passphrase: setupPassphrase,
            setupSecret: setupSecret.trim() || undefined,
          },
          idToken
        );
        setCeoSessionToken(res.ceoSessionToken);
        syncDraftsFromOverview(res.overview);
        setSetupPassphrase('');
        setSetupSecret('');
        await refreshPlatform();
        flashNotice('Founder & CEO account permanently bound to your verified UID.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to complete Founder setup.');
      } finally {
        setLoading(false);
      }
    };

    return (
      <div className="max-w-[580px] mx-auto px-5 py-12 space-y-6 animate-nexora-in">
        <div className="bg-[#0B1220] text-white rounded-xl p-6 space-y-2">
          <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[#93C5FD]">
            <Crown className="w-4 h-4" />
            <span>Initial Setup</span>
          </div>
          <h2 className="font-display text-[24px] font-bold">
            Initialize Founder & CEO Account
          </h2>
          <p className="text-[13.5px] text-[#CBD5E1] leading-relaxed">
            This one-time setup binds permanent administrative ownership directly to your verified
            account ID ({user.uid.slice(0, 10)}…). Once claimed, no one else can run this setup.
          </p>
        </div>

        {!isVerified && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-[13px] text-amber-900">
            Verify your email address first (banner above) before claiming Founder & CEO access.
          </div>
        )}

        <form
          onSubmit={handleClaim}
          className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1.5">
                Executive Name
              </label>
              <input
                type="text"
                required
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                placeholder="Your full name"
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1.5">
                Executive Title
              </label>
              <input
                type="text"
                required
                value={setupTitle}
                onChange={(e) => setSetupTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[14px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#334155] mb-1.5">
              Master CEO Passphrase (minimum 10 characters)
            </label>
            <input
              type="password"
              required
              minLength={10}
              value={setupPassphrase}
              onChange={(e) => setSetupPassphrase(e.target.value)}
              placeholder="Choose a strong private passphrase"
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[14px]"
            />
            <p className="text-[11.5px] text-[#64748B] mt-1">
              Stored strictly as a salted cryptographic hash on the server — never in plaintext.
            </p>
          </div>

          {config.setupSecretConfigured && (
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1.5">
                Server Setup Secret (CEO_SETUP_SECRET)
              </label>
              <input
                type="password"
                required
                value={setupSecret}
                onChange={(e) => setSetupSecret(e.target.value)}
                placeholder="Required by server configuration"
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[14px]"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-[13px] text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !isVerified}
            className="w-full h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Securing Founder Account...' : 'Bind Founder & CEO Account'}
          </button>
        </form>
      </div>
    );
  }

  // Case 2: Configured, but caller is NOT the Founder/CEO account
  if (config?.founderConfigured && !me?.isFounderCeo) {
    return (
      <div className="max-w-[540px] mx-auto px-5 py-20 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="font-display text-[22px] font-bold text-[#0B1220]">
          Restricted Administration Area
        </h2>
        <p className="text-[14px] text-[#64748B]">
          Only the verified Founder & CEO account may unlock or view the CEO Control Center.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="px-5 py-2.5 rounded-lg bg-[#0B1220] text-white text-[13.5px] font-semibold cursor-pointer"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  // Case 3: Verified Founder/CEO, needs session passphrase unlock
  if (!ceoSessionToken || !overview) {
    const handleUnlock = async (e: FormEvent) => {
      e.preventDefault();
      setError('');
      setLoading(true);
      try {
        const idToken = await user.getIdToken();
        const res = await unlockCeoSession(unlockPassphrase, idToken);
        setCeoSessionToken(res.ceoSessionToken);
        syncDraftsFromOverview(res.overview);
        setUnlockPassphrase('');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to unlock CEO Control Center.');
      } finally {
        setLoading(false);
      }
    };

    return (
      <div className="max-w-[460px] mx-auto px-5 py-16 space-y-5 animate-nexora-in">
        <div className="bg-[#0B1220] text-white rounded-xl p-6 space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[#93C5FD]">
            <Crown className="w-4 h-4" />
            <span>{me?.founderTitle || 'Founder & CEO'}</span>
          </div>
          <h2 className="font-display text-[22px] font-bold">Unlock CEO Control Center</h2>
          <p className="text-[13px] text-[#CBD5E1]">
            Confirm your Master CEO Passphrase to start a short-lived in-memory admin session.
          </p>
        </div>

        <form
          onSubmit={handleUnlock}
          className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-4"
        >
          <div>
            <label className="block text-[13px] font-medium text-[#334155] mb-1.5">
              Master CEO Passphrase
            </label>
            <input
              type="password"
              required
              value={unlockPassphrase}
              onChange={(e) => setUnlockPassphrase(e.target.value)}
              placeholder="Enter passphrase"
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[14px]"
            />
          </div>
          {error && (
            <p role="alert" className="text-[13px] text-red-600">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <KeyRound className="w-4 h-4" />
            <span>{loading ? 'Verifying...' : 'Unlock Control Center'}</span>
          </button>
        </form>
      </div>
    );
  }

  const runCeoAction = async (
    action: (idToken: string, token: string) => Promise<CeoOverviewData>,
    successMsg: string
  ) => {
    setError('');
    setLoading(true);
    try {
      const idToken = await user.getIdToken();
      const updated = await action(idToken, ceoSessionToken);
      syncDraftsFromOverview(updated);
      await refreshPlatform();
      flashNotice(successMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = overview.users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  const filteredOrders = overview.orders.filter(
    (o) => orderStatusFilter === 'all' || o.status === orderStatusFilter
  );

  const maxFeatureUsage = Math.max(1, ...overview.usageByFeature.map((f) => f.count));

  return (
    <div className="max-w-[1320px] mx-auto px-5 sm:px-8 py-6 space-y-6 animate-nexora-in">
      {/* Executive Header */}
      <div className="bg-[#0B1220] text-white rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[#93C5FD]">
            <Crown className="w-4 h-4" />
            <span>{overview.founder.title} of NEXORA</span>
          </div>
          <h2 className="font-display text-[24px] font-bold">
            {overview.founder.displayName || 'CEO Control Center'}
          </h2>
          <p className="text-[12.5px] text-[#CBD5E1] tabular-nums">
            Permanent admin access active · Verified UID {overview.founder.uid.slice(0, 10)}… ·{' '}
            {overview.metrics.totalUsers} accounts · {overview.metrics.totalApiRequests} measured requests
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] border border-[#334155] text-[12.5px] font-medium text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void clearCeoSession()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#0B1220] text-[12.5px] font-semibold cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock Session</span>
          </button>
        </div>
      </div>

      {/* Feedback Notices */}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E2E8F2]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#475569] hover:bg-[#F6F8FC] hover:text-[#0B1220]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. OVERVIEW & REAL ANALYTICS */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            {[
              ['Registered Users', overview.metrics.totalUsers, `${overview.metrics.proUsers} Pro · ${overview.metrics.freeUsers} Free`],
              ['Verified Revenue', `$${overview.metrics.totalVerifiedRevenueUsd.toFixed(2)}`, `${overview.metrics.paidOrdersCount} paid orders`],
              ['Measured API Usage', overview.metrics.totalApiRequests, `${overview.metrics.enabledFeaturesCount}/${overview.metrics.totalFeaturesCount} features active`],
              ['Open Attention Items', overview.metrics.openTicketsCount + overview.metrics.unresolvedAlertsCount, `${overview.metrics.openTicketsCount} tickets · ${overview.metrics.unresolvedAlertsCount} alerts`],
            ].map(([label, value, sub]) => (
              <div key={String(label)} className="bg-white border border-[#E2E8F2] rounded-xl p-5">
                <div className="text-[12px] text-[#64748B] font-medium">{label}</div>
                <div className="font-display text-[26px] font-bold text-[#0B1220] mt-1">{value}</div>
                <div className="text-[12px] text-[#475569] mt-1">{sub}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
                  Live Usage by Platform Feature
                </h3>
                <p className="text-[12.5px] text-[#64748B]">
                  Reflects real requests verified by the backend since server startup.
                </p>
              </div>
              <Activity className="w-4 h-4 text-[#2563EB]" />
            </div>

            <div className="space-y-2.5">
              {overview.usageByFeature.map((row) => (
                <div key={row.featureKey} className="grid grid-cols-12 items-center gap-3 text-[13px]">
                  <div className="col-span-5 sm:col-span-4 truncate text-[#0B1220] font-medium">
                    {row.label}
                  </div>
                  <div className="col-span-5 sm:col-span-7 h-2.5 rounded-full bg-[#EEF2F8] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2563EB]"
                      style={{ width: `${row.count > 0 ? Math.max(4, Math.round((row.count / maxFeatureUsage) * 100)) : 0}%` }}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 text-right font-mono tabular-nums text-[#334155]">
                    {row.count}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. USERS & ROLES */}
      {tab === 'users' && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#E2E8F2] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
                User Accounts & Role Permissions
              </h3>
              <p className="text-[12px] text-[#64748B]">
                Founder & CEO privileges are permanent and cannot be revoked.
              </p>
            </div>
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search name, email, or UID..."
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] w-full sm:w-[260px]"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#F6F8FC] border-b border-[#E2E8F2] text-[#475569]">
                  <th className="px-4 py-3 font-medium">Account</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Effective Plan</th>
                  <th className="px-4 py-3 font-medium">Usage</th>
                  <th className="px-4 py-3 font-medium text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F8]">
                {filteredUsers.map((u) => {
                  const isFounderRow = u.role === 'founder_ceo';
                  return (
                    <tr key={u.uid}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#0B1220]">{u.displayName}</div>
                        <div className="text-[11.5px] text-[#64748B]">
                          {u.email || u.uid}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0B1220]">
                        {isFounderRow ? 'Founder & CEO' : u.role === 'admin' ? 'Admin' : 'User'}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <span className={u.plan === 'pro' ? 'text-[#2563EB] font-semibold' : 'text-[#475569]'}>
                          {u.plan === 'pro' ? 'Pro' : 'Free'}
                        </span>
                        {u.manualOverride && (
                          <span className="text-[11.5px] text-[#64748B]"> · CEO override</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] text-[#475569] tabular-nums">
                        {u.requestsToday} today / {u.totalRequests} total
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isFounderRow ? (
                          <span className="text-[12px] font-medium text-[#2563EB]">
                            Permanent Access
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <select
                              aria-label={`Role for ${u.displayName}`}
                              value={u.role === 'admin' ? 'admin' : 'user'}
                              onChange={(e) =>
                                void runCeoAction(
                                  (idT, cT) =>
                                    ceoUpdateUserAccess(
                                      u.uid,
                                      { role: e.target.value as 'user' | 'admin' },
                                      idT,
                                      cT
                                    ),
                                  `Updated role for ${u.displayName}.`
                                )
                              }
                              className="h-8 px-2 rounded-md border border-[#CBD5E1] text-[12px] bg-white"
                            >
                              <option value="user">User</option>
                              <option value="admin">Admin</option>
                            </select>
                            <select
                              aria-label={`Plan override for ${u.displayName}`}
                              value={u.manualOverride ? u.plan : 'none'}
                              onChange={(e) =>
                                void runCeoAction(
                                  (idT, cT) =>
                                    ceoUpdateUserAccess(
                                      u.uid,
                                      {
                                        planOverride: e.target.value as 'none' | 'free' | 'pro',
                                      },
                                      idT,
                                      cT
                                    ),
                                  `Updated plan access for ${u.displayName}.`
                                )
                              }
                              className="h-8 px-2 rounded-md border border-[#CBD5E1] text-[12px] bg-white"
                            >
                              <option value="none">Default (Billing)</option>
                              <option value="pro">Grant Pro</option>
                              <option value="free">Force Free</option>
                            </select>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                      No matching accounts found yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. PLANS & LIMITS */}
      {tab === 'plans' && freeDraft && proDraft && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[
            { draft: freeDraft, setDraft: setFreeDraft, planId: 'free' as const },
            { draft: proDraft, setDraft: setProDraft, planId: 'pro' as const },
          ].map(({ draft, setDraft, planId }) => (
            <div
              key={planId}
              className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[18px] font-bold text-[#0B1220]">
                  {draft.name} Plan Configuration
                </h3>
                <span className="text-[12px] font-medium text-[#2563EB] uppercase">
                  {planId}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Plan Name
                  </label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Monthly Price (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.monthlyUsd}
                    onChange={(e) => setDraft({ ...draft, monthlyUsd: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Yearly Price (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.yearlyUsd}
                    onChange={(e) => setDraft({ ...draft, yearlyUsd: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Monthly Price (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.monthlyPkr}
                    onChange={(e) => setDraft({ ...draft, monthlyPkr: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Yearly Price (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.yearlyPkr}
                    onChange={(e) => setDraft({ ...draft, yearlyPkr: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    AI Chat Daily Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={draft.limits.aiChatDailyLimit}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        limits: { ...draft.limits, aiChatDailyLimit: Number(e.target.value) },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Basic Builder Daily Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={draft.limits.basicBuilderDailyLimit}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        limits: {
                          ...draft.limits,
                          basicBuilderDailyLimit: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Website Scan Daily Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={draft.limits.websiteScanDailyLimit}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        limits: {
                          ...draft.limits,
                          websiteScanDailyLimit: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Max Projects
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={draft.limits.maxProjects}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        limits: { ...draft.limits, maxProjects: Number(e.target.value) },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Max Storage (MB)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={draft.limits.maxStorageMb}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        limits: { ...draft.limits, maxStorageMb: Number(e.target.value) },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">
                  Tagline
                </label>
                <input
                  type="text"
                  value={draft.tagline}
                  onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px]"
                />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  void runCeoAction(
                    (idT, cT) =>
                      ceoUpdatePlan(
                        {
                          planId,
                          name: draft.name,
                          tagline: draft.tagline,
                          monthlyUsd: draft.monthlyUsd,
                          yearlyUsd: draft.yearlyUsd,
                          monthlyPkr: draft.monthlyPkr,
                          yearlyPkr: draft.yearlyPkr,
                          limits: draft.limits,
                        },
                        idT,
                        cT
                      ),
                    `Saved ${draft.name} plan settings.`
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save {draft.name} Plan</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 4. FEATURE FLAGS */}
      {tab === 'features' && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#E2E8F2]">
            <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
              Platform Feature Availability & Plan Gating
            </h3>
            <p className="text-[12.5px] text-[#64748B]">
              Changes enforce immediately on backend API routes and pricing pages.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#F6F8FC] border-b border-[#E2E8F2] text-[#475569]">
                  <th className="px-4 py-3 font-medium">Feature</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Plan Required</th>
                  <th className="px-4 py-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F8]">
                {overview.features.map((f) => (
                  <tr key={f.key}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#0B1220]">{f.label}</div>
                      <div className="text-[11.5px] text-[#64748B]">{f.description}</div>
                    </td>
                    <td className="px-4 py-3 capitalize text-[#475569]">{f.category}</td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Plan requirement for ${f.label}`}
                        value={f.requiredPlan}
                        onChange={(e) =>
                          void runCeoAction(
                            (idT, cT) =>
                              ceoUpdateFeature(
                                f.key,
                                { requiredPlan: e.target.value as 'free' | 'pro' },
                                idT,
                                cT
                              ),
                            `${f.label} set to ${e.target.value.toUpperCase()}.`
                          )
                        }
                        className="h-8 px-2 rounded-md border border-[#CBD5E1] text-[12px] bg-white"
                      >
                        <option value="free">Free</option>
                        <option value="pro">Pro Only</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          void runCeoAction(
                            (idT, cT) =>
                              ceoUpdateFeature(f.key, { enabled: !f.enabled }, idT, cT),
                            `${f.label} ${f.enabled ? 'disabled' : 'enabled'}.`
                          )
                        }
                        className={`h-8 px-3 rounded-md text-[12px] font-semibold cursor-pointer ${
                          f.enabled
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {f.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. REVENUE & SUBSCRIPTION LEDGER */}
      {tab === 'revenue' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums">
            {[
              ['Verified Revenue (USD)', `$${overview.metrics.totalVerifiedRevenueUsd.toFixed(2)}`],
              ['Paid Orders', overview.metrics.paidOrdersCount],
              ['Pending / Intents', overview.metrics.pendingOrdersCount],
              ['Refunded', overview.metrics.refundedOrdersCount],
            ].map(([label, val]) => (
              <div key={String(label)} className="bg-white border border-[#E2E8F2] rounded-xl p-4">
                <div className="text-[12px] text-[#64748B]">{label}</div>
                <div className="font-display text-[22px] font-bold text-[#0B1220] mt-1">{val}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F2] flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
                Subscription & Payment Records
              </h3>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] text-[12.5px] bg-white"
              >
                <option value="all">All statuses</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="awaiting_checkout">Awaiting checkout</option>
                <option value="pending_provider_setup">Setup required</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F6F8FC] border-b border-[#E2E8F2] text-[#475569]">
                    <th className="px-4 py-3 font-medium">Reference</th>
                    <th className="px-4 py-3 font-medium">User</th>
                    <th className="px-4 py-3 font-medium">Cycle & Provider</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F8]">
                  {filteredOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="px-4 py-3 font-mono text-[12px] text-[#0B1220]">
                        {ord.invoiceNumber || ord.id}
                      </td>
                      <td className="px-4 py-3 text-[12px] text-[#475569]">{ord.ownerId.slice(0, 12)}…</td>
                      <td className="px-4 py-3 capitalize text-[#0B1220]">
                        {ord.cycle} · {ord.provider}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[#0B1220]">
                        {ord.displayAmount || `$${ord.amountUsd.toFixed(2)} ${ord.currency}`}
                      </td>
                      <td className="px-4 py-3 capitalize text-[#334155]">{ord.status.replace(/_/g, ' ')}</td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                        No payment orders recorded yet. Real checkout intents and verified payments appear here automatically.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. ANNOUNCEMENTS */}
      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-4">
            <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
              New Platform Announcement
            </h3>
            <input
              type="text"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Headline (e.g. Scheduled Maintenance)"
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px]"
            />
            <textarea
              rows={3}
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="Message displayed to users inside NEXORA"
              className="w-full p-3 rounded-lg border border-[#CBD5E1] text-[13.5px]"
            />
            <select
              value={annTone}
              onChange={(e) => setAnnTone(e.target.value as 'info' | 'success' | 'warning')}
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px] bg-white"
            >
              <option value="info">Info (Electric Blue)</option>
              <option value="success">Success (Emerald)</option>
              <option value="warning">Warning (Amber)</option>
            </select>
            <button
              type="button"
              disabled={loading || annTitle.trim().length < 2 || annMessage.trim().length < 4}
              onClick={() => {
                void runCeoAction(
                  (idT, cT) =>
                    ceoCreateAnnouncement(
                      {
                        title: annTitle.trim(),
                        message: annMessage.trim(),
                        tone: annTone,
                        published: true,
                      },
                      idT,
                      cT
                    ),
                  'Announcement published live.'
                ).then(() => {
                  setAnnTitle('');
                  setAnnMessage('');
                });
              }}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>Publish Announcement</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-3">
            <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
              Active & Draft Announcements
            </h3>
            {overview.announcements.length === 0 ? (
              <p className="text-[13.5px] text-[#64748B] py-4">
                No announcements created yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EEF2F8]">
                {overview.announcements.map((a) => (
                  <div key={a.id} className="py-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#0B1220] text-[14px]">{a.title}</div>
                      <p className="text-[13px] text-[#475569] mt-0.5">{a.message}</p>
                      <div className="text-[11.5px] text-[#64748B] mt-1">
                        {a.tone} · {a.published ? 'Published' : 'Draft'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void runCeoAction(
                            (idT, cT) => ceoToggleAnnouncement(a.id, !a.published, idT, cT),
                            a.published ? 'Announcement unpublished.' : 'Announcement published.'
                          )
                        }
                        className="h-8 px-2.5 rounded-md border border-[#CBD5E1] text-[12px] font-medium cursor-pointer"
                      >
                        {a.published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${a.title}`}
                        onClick={() =>
                          void runCeoAction(
                            (idT, cT) => ceoDeleteAnnouncement(a.id, idT, cT),
                            'Announcement deleted.'
                          )
                        }
                        className="h-8 w-8 rounded-md border border-red-200 text-red-600 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. SYSTEM SETTINGS */}
      {tab === 'system' && sysDraft && (
        <div className="max-w-[700px] bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-4">
          <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
            Platform System Settings
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
                Platform Name
              </label>
              <input
                type="text"
                value={sysDraft.platformName}
                onChange={(e) => setSysDraft({ ...sysDraft, platformName: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
                Support Contact Email
              </label>
              <input
                type="email"
                value={sysDraft.supportEmail}
                onChange={(e) => setSysDraft({ ...sysDraft, supportEmail: e.target.value })}
                placeholder="support@nexora.example"
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px]"
              />
            </div>
          </div>
          <label className="flex items-center gap-2.5 text-[13.5px] text-[#0B1220] cursor-pointer">
            <input
              type="checkbox"
              checked={sysDraft.signupsEnabled}
              onChange={(e) => setSysDraft({ ...sysDraft, signupsEnabled: e.target.checked })}
            />
            <span>Allow new user signups</span>
          </label>
          <label className="flex items-center gap-2.5 text-[13.5px] text-[#0B1220] cursor-pointer">
            <input
              type="checkbox"
              checked={sysDraft.maintenanceEnabled}
              onChange={(e) => setSysDraft({ ...sysDraft, maintenanceEnabled: e.target.checked })}
            />
            <span>Display maintenance banner across workspace</span>
          </label>
          <div>
            <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
              Maintenance Banner Text
            </label>
            <input
              type="text"
              value={sysDraft.maintenanceBanner}
              onChange={(e) => setSysDraft({ ...sysDraft, maintenanceBanner: e.target.value })}
              placeholder="Optional notice shown when maintenance mode is enabled"
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px]"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              void runCeoAction(
                (idT, cT) =>
                  ceoUpdateSystemSettings(
                    {
                      platformName: sysDraft.platformName,
                      supportEmail: sysDraft.supportEmail,
                      signupsEnabled: sysDraft.signupsEnabled,
                      maintenanceBanner: sysDraft.maintenanceBanner,
                      maintenanceEnabled: sysDraft.maintenanceEnabled,
                    },
                    idT,
                    cT
                  ),
                'System settings saved.'
              )
            }
            className="inline-flex items-center gap-1.5 h-10 px-5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save System Settings</span>
          </button>
        </div>
      )}

      {/* 8. SECURITY ALERTS & AUDIT LOGS */}
      {tab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-3">
            <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
              Security Alerts
            </h3>
            {overview.securityAlerts.length === 0 ? (
              <p className="text-[13px] text-[#64748B]">No security alerts recorded.</p>
            ) : (
              <div className="divide-y divide-[#EEF2F8]">
                {overview.securityAlerts.map((al) => (
                  <div key={al.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#0B1220]">{al.title}</div>
                      <p className="text-[12px] text-[#475569] mt-0.5">{al.detail}</p>
                      <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
                        {al.severity.toUpperCase()} · {al.actorInfo} ·{' '}
                        {new Date(al.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void runCeoAction(
                          (idT, cT) => ceoResolveSecurityAlert(al.id, !al.resolved, idT, cT),
                          al.resolved ? 'Alert reopened.' : 'Alert marked resolved.'
                        )
                      }
                      className="h-7 px-2.5 rounded-md border border-[#CBD5E1] text-[11.5px] font-medium shrink-0 cursor-pointer"
                    >
                      {al.resolved ? 'Reopen' : 'Resolve'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-3">
            <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
              Audit Log
            </h3>
            {overview.auditLogs.length === 0 ? (
              <p className="text-[13px] text-[#64748B]">No administrative events recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#EEF2F8] max-h-[520px] overflow-y-auto">
                {overview.auditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 text-[12.5px]">
                    <div className="font-semibold text-[#0B1220]">
                      {log.action} · <span className="font-normal text-[#475569]">{log.target}</span>
                    </div>
                    <div className="text-[#475569] mt-0.5">{log.detail}</div>
                    <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                      {log.actorEmail || log.actorUid} ({log.actorRole}) ·{' '}
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 9. SUPPORT REQUESTS */}
      {tab === 'support' && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-6 space-y-4">
          <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
            User Support Requests
          </h3>
          {overview.tickets.length === 0 ? (
            <p className="text-[13.5px] text-[#64748B]">
              No support requests submitted yet. Users can submit tickets directly from their Profile page.
            </p>
          ) : (
            <div className="divide-y divide-[#EEF2F8]">
              {overview.tickets.map((tkt) => (
                <div key={tkt.id} className="py-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[14.5px] font-semibold text-[#0B1220]">{tkt.subject}</div>
                      <div className="text-[12px] text-[#64748B]">
                        {tkt.ownerName} ({tkt.ownerEmail}) · {tkt.category} ·{' '}
                        {new Date(tkt.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <select
                      aria-label={`Status for ${tkt.subject}`}
                      value={tkt.status}
                      onChange={(e) =>
                        void runCeoAction(
                          (idT, cT) =>
                            ceoUpdateSupportTicket(
                              tkt.id,
                              { status: e.target.value as SupportTicketStatus },
                              idT,
                              cT
                            ),
                          'Support request status updated.'
                        )
                      }
                      className="h-8 px-2.5 rounded-md border border-[#CBD5E1] text-[12px] bg-white"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                  <p className="text-[13.5px] text-[#334155] leading-relaxed">{tkt.message}</p>
                  {tkt.adminReply && (
                    <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[12.5px] text-[#1E3A8A]">
                      <strong>Official reply:</strong> {tkt.adminReply}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ticketReplies[tkt.id] ?? ''}
                      onChange={(e) =>
                        setTicketReplies((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                      }
                      placeholder="Write a reply..."
                      className="flex-1 h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px]"
                    />
                    <button
                      type="button"
                      disabled={!(ticketReplies[tkt.id] ?? '').trim() || loading}
                      onClick={() => {
                        const replyText = (ticketReplies[tkt.id] ?? '').trim();
                        void runCeoAction(
                          (idT, cT) =>
                            ceoUpdateSupportTicket(
                              tkt.id,
                              { status: 'resolved', adminReply: replyText },
                              idT,
                              cT
                            ),
                          'Reply sent and ticket resolved.'
                        ).then(() => {
                          setTicketReplies((prev) => ({ ...prev, [tkt.id]: '' }));
                        });
                      }}
                      className="h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Reply & Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
