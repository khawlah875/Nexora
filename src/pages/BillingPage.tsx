import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Crown,
  Download,
  Globe,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { listUserBillingOrders, recordBillingOrder } from '../lib/firestoreService';
import {
  downgradeToFreePlan,
  downloadPaymentInvoice,
  fetchBillingStatus,
  fetchHealthStatus,
  initiatePaymentCheckout,
  verifyPaymentOrder,
  type CheckoutApiResult,
} from '../lib/platformApi';
import type {
  AppRoute,
  BillingOrderRecord,
  BillingProviderInfo,
  HealthStatus,
  PaymentProviderId,
  PaymentStatus,
  SubscriptionEntitlement,
} from '../types/platform';

interface BillingPageProps {
  onNavigate: (route: AppRoute) => void;
}

const PROVIDERS: Array<{
  id: PaymentProviderId;
  label: string;
  region: string;
  detail: string;
  icon: typeof CreditCard;
}> = [
  {
    id: 'card',
    label: 'Debit & Credit Cards',
    region: 'Global (Stripe)',
    detail: 'Visa, Mastercard, and Amex via hosted secure checkout. No raw card details stored.',
    icon: CreditCard,
  },
  {
    id: 'jazzcash',
    label: 'JazzCash',
    region: 'Pakistan (PKR)',
    detail: 'Mobile wallet and voucher merchant gateway with server-signed HMAC verification.',
    icon: Smartphone,
  },
  {
    id: 'easypaisa',
    label: 'Easypaisa',
    region: 'Pakistan (PKR)',
    detail: 'Easypaisa merchant checkout flow with server-side hash signing and IPN verification.',
    icon: Smartphone,
  },
  {
    id: 'international',
    label: 'International Payments',
    region: 'Multi-Currency',
    detail: 'Global wallets and cross-border card settlement via Stripe Hosted Checkout.',
    icon: Globe,
  },
];

const STATUS_META: Record<PaymentStatus, { label: string; className: string }> = {
  pending_provider_setup: {
    label: 'Setup required',
    className: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  },
  awaiting_checkout: {
    label: 'Awaiting checkout',
    className: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  },
  pending: {
    label: 'Pending',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  paid: {
    label: 'Paid',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  failed: {
    label: 'Failed',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-[#F8FAFC] text-[#64748B] border-[#CBD5E1]',
  },
  refunded: {
    label: 'Refunded',
    className: 'bg-amber-50 text-amber-900 border-amber-300',
  },
};

function formatOrderAmount(order: BillingOrderRecord): string {
  if (order.displayAmount) return order.displayAmount;
  if (order.currency === 'PKR') {
    const pkr = order.cycle === 'yearly' ? 52800 : 5300;
    return `PKR ${pkr.toLocaleString()}`;
  }
  return `$${order.amountUsd.toFixed(2)} USD`;
}

function generateIdempotencyKey(provider: PaymentProviderId, cycle: 'monthly' | 'yearly'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `chk_${provider}_${cycle}_${rand}`;
}

function downloadIntentFallbackReceipt(order: BillingOrderRecord, userEmail: string): void {
  const amount = formatOrderAmount(order);
  const created = order.createdAt ? new Date(order.createdAt).toUTCString() : 'Unknown date';
  const lines = [
    'NEXORA — CHECKOUT INTENT RECEIPT (UNPAID)',
    '==========================================',
    `Order ID:      ${order.id}`,
    `Account Email: ${userEmail || 'Unknown'}`,
    `Date:          ${created}`,
    `Plan:          NEXORA Pro (${order.cycle})`,
    `Provider:      ${order.provider.toUpperCase()}`,
    `Status:        ${STATUS_META[order.status]?.label ?? order.status}`,
    `Listed Amount: ${amount}`,
    'Amount Paid:   0.00 (NOT PAID)',
    '',
    'This record is a checkout intent saved before payment completed.',
    'It is NOT proof of payment and no card details were collected.',
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `NEXORA-Intent-${order.id}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function parseBillingHashParams(): URLSearchParams {
  const hash = window.location.hash || '';
  const qIndex = hash.indexOf('?');
  return qIndex === -1 ? new URLSearchParams() : new URLSearchParams(hash.slice(qIndex + 1));
}

const ALLOWED_CHECKOUT_FORM_HOSTS = new Set([
  'easypay.easypaisa.com.pk',
  'easypaystg.easypaisa.com.pk',
]);

function submitSignedCheckoutForm(formPayload: {
  actionUrl: string;
  method: 'POST';
  fields: Record<string, string>;
}): boolean {
  try {
    const parsed = new URL(formPayload.actionUrl);
    if (parsed.protocol !== 'https:' || !ALLOWED_CHECKOUT_FORM_HOSTS.has(parsed.hostname)) {
      return false;
    }
    const form = document.createElement('form');
    form.method = formPayload.method;
    form.action = parsed.toString();
    form.style.display = 'none';
    for (const [key, value] of Object.entries(formPayload.fields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = String(value);
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
    return true;
  } catch {
    return false;
  }
}

export function BillingPage({ onNavigate }: BillingPageProps) {
  const { user, profile, isVerified } = useAuth();
  const { config, me, refreshPlatform } = usePlatform();
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [downgrading, setDowngrading] = useState(false);
  const [confirmDowngrade, setConfirmDowngrade] = useState(false);
  const [provider, setProvider] = useState<PaymentProviderId>('card');
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [providerSpecs, setProviderSpecs] = useState<BillingProviderInfo[]>([]);
  const [webhookBaseUrl, setWebhookBaseUrl] = useState('');
  const [entitlement, setEntitlement] = useState<SubscriptionEntitlement | null>(null);
  const [serverOrders, setServerOrders] = useState<BillingOrderRecord[]>([]);
  const [firestoreOrders, setFirestoreOrders] = useState<BillingOrderRecord[]>([]);
  const [persistenceNote, setPersistenceNote] = useState('');
  const [result, setResult] = useState<CheckoutApiResult | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);
  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const attemptKeyRef = useRef<string | null>(null);
  const handledReturnRef = useRef(false);

  const loadBillingData = useCallback(async () => {
    void fetchHealthStatus().then(setHealth).catch(() => {});

    if (!user) {
      setServerOrders([]);
      setFirestoreOrders([]);
      setEntitlement(null);
      return;
    }

    try {
      const idToken = await user.getIdToken();
      const status = await fetchBillingStatus(idToken);
      setEntitlement(status.entitlement);
      setProviderSpecs(status.providers);
      setWebhookBaseUrl(status.webhookBaseUrl);
      setServerOrders(status.orders);
      setPersistenceNote(status.serverPersistenceNote);
    } catch {
      // Keep UI functional even if health/status request fails transiently
    }

    if (isVerified) {
      try {
        const fsOrders = await listUserBillingOrders(user.uid);
        setFirestoreOrders(
          fsOrders.map((ord) => ({
            ...ord,
            source: 'firestore' as const,
            displayAmount: formatOrderAmount(ord),
          }))
        );
      } catch {
        // Ignore Firestore read errors gracefully
      }
    }
  }, [user, isVerified]);

  useEffect(() => {
    void loadBillingData();
  }, [loadBillingData]);

  // Verify payment status on return from hosted checkout (never trust URL params alone)
  useEffect(() => {
    if (!user || handledReturnRef.current) return;
    const params = parseBillingHashParams();
    const paymentParam = params.get('payment');
    const orderIdParam = params.get('orderId');
    const sessionIdParam = params.get('session_id') || undefined;
    if (!paymentParam || !orderIdParam) return;

    handledReturnRef.current = true;
    const returnedState =
      paymentParam === 'cancelled'
        ? 'cancelled'
        : paymentParam === 'failed'
          ? 'failed'
          : undefined;

    void (async () => {
      setVerifyingOrderId(orderIdParam);
      setVerifyNotice({
        tone: 'info',
        text: 'Verifying payment status directly with the server and payment provider...',
      });
      try {
        const idToken = await user.getIdToken();
        const verified = await verifyPaymentOrder(
          {
            orderId: orderIdParam,
            providerSessionId: sessionIdParam,
            returnedState,
          },
          idToken
        );
        setEntitlement(verified.entitlement);
        setVerifyNotice({
          tone: verified.verified ? 'success' : verified.order.status === 'failed' ? 'error' : 'info',
          text: verified.message,
        });
        await loadBillingData();
      } catch (err) {
        setVerifyNotice({
          tone: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to verify payment status. Please check billing history.',
        });
      } finally {
        setVerifyingOrderId(null);
      }
    })();
  }, [user, loadBillingData]);

  // Reset idempotency key when user intentionally changes plan or provider
  useEffect(() => {
    attemptKeyRef.current = null;
  }, [provider, cycle]);

  const activeProviderSpec = useMemo(
    () => providerSpecs.find((p) => p.id === provider),
    [providerSpecs, provider]
  );

  const mergedOrders = useMemo(() => {
    const serverById = new Set(serverOrders.map((o) => o.id));
    const uniqueFirestore = firestoreOrders.filter((fo) => !serverById.has(fo.id));
    return [...serverOrders, ...uniqueFirestore].sort((a, b) =>
      String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? ''))
    );
  }, [serverOrders, firestoreOrders]);

  const isProActive = Boolean(
    me?.isFounderCeo ||
      me?.effectivePlan === 'pro' ||
      (entitlement ? entitlement.plan === 'pro' : profile?.plan === 'pro')
  );
  const freePlan = config?.plans.free;
  const proPlan = config?.plans.pro;
  const proMonthlyUsd = proPlan?.monthlyUsd ?? 19;
  const proYearlyUsd = proPlan?.yearlyUsd ?? 190;
  const proMonthlyPkr = proPlan?.monthlyPkr ?? 5300;
  const proYearlyPkr = proPlan?.yearlyPkr ?? 52800;

  const handleDowngrade = async () => {
    if (!user) return;
    setDowngrading(true);
    setError('');
    try {
      const idToken = await user.getIdToken();
      const res = await downgradeToFreePlan(idToken);
      setEntitlement(res.entitlement);
      setConfirmDowngrade(false);
      setVerifyNotice({ tone: 'info', text: res.message });
      await loadBillingData();
      await refreshPlatform();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to downgrade plan.');
    } finally {
      setDowngrading(false);
    }
  };

  const handleCheckout = async () => {
    setError('');
    setResult(null);
    setVerifyNotice(null);

    if (!user) {
      onNavigate('auth');
      return;
    }

    if (!isVerified) {
      setError('Please verify your email address (check the banner above) before starting checkout.');
      return;
    }

    setLoading(true);
    try {
      const idToken = await user.getIdToken();
      const idempotencyKey =
        attemptKeyRef.current ?? generateIdempotencyKey(provider, cycle);
      attemptKeyRef.current = idempotencyKey;

      const response = await initiatePaymentCheckout(
        {
          provider,
          cycle,
          idempotencyKey,
        },
        idToken
      );

      setResult(response);

      // Reset attempt key after terminal outcomes so user can start a fresh checkout on retry
      if (
        response.status === 'failed' ||
        response.status === 'cancelled' ||
        response.status === 'refunded'
      ) {
        attemptKeyRef.current = null;
      }

      // Persist immutable checkout intent in Firestore using matching server orderId (no duplicates)
      if (!response.duplicate) {
        const intentStatus =
          response.status === 'awaiting_checkout' ? 'awaiting_checkout' : 'pending_provider_setup';
        try {
          const fsOrder = await recordBillingOrder({
            orderId: response.orderId,
            cycle: response.cycle,
            provider: response.provider,
            amountUsd: response.amountUsd,
            currency: response.currency,
            status: intentStatus,
          });
          setFirestoreOrders((prev) => [
            { ...fsOrder, source: 'firestore' },
            ...prev.filter((o) => o.id !== fsOrder.id),
          ]);
        } catch {
          // Server order ledger remains authoritative
        }
      }

      await loadBillingData();

      // Only redirect when provider returned a real hosted checkout URL or allowlisted signed form
      if (response.configured && response.checkoutUrl) {
        window.location.assign(response.checkoutUrl);
      } else if (response.configured && response.formPayload) {
        const submitted = submitSignedCheckoutForm(response.formPayload);
        if (!submitted) {
          setError('Blocked unverified payment gateway redirect URL.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare checkout.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOrder = async (orderId: string) => {
    if (!user) return;
    setError('');
    setVerifyingOrderId(orderId);
    try {
      const idToken = await user.getIdToken();
      const verified = await verifyPaymentOrder({ orderId }, idToken);
      setEntitlement(verified.entitlement);
      setVerifyNotice({
        tone: verified.verified ? 'success' : verified.order.status === 'failed' ? 'error' : 'info',
        text: verified.message,
      });
      await loadBillingData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify transaction.');
    } finally {
      setVerifyingOrderId(null);
    }
  };

  const handleDownloadInvoice = async (order: BillingOrderRecord) => {
    if (!user) return;
    setError('');
    setDownloadingOrderId(order.id);
    try {
      if (order.source === 'server') {
        const idToken = await user.getIdToken();
        await downloadPaymentInvoice(order.id, idToken);
      } else {
        downloadIntentFallbackReceipt(order, user.email || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download invoice.');
    } finally {
      setDownloadingOrderId(null);
    }
  };

  return (
    <div className="max-w-[1080px] mx-auto px-5 sm:px-8 py-8 space-y-8 animate-nexora-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[26px] font-bold text-[#0B1220]">
            Plans & Payment Architecture
          </h2>
          <p className="mt-1 text-[14px] text-[#64748B]">
            Current plan:{' '}
            <strong className="text-[#0B1220]">
              {isProActive ? 'NEXORA Pro' : 'NEXORA Free'}
            </strong>
            . Raw card numbers are never collected or stored on NEXORA servers.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
          <button
            type="button"
            onClick={() => setCycle('monthly')}
            className={`px-4 py-1.5 rounded-md text-[13px] font-medium cursor-pointer ${
              cycle === 'monthly' ? 'bg-white text-[#0B1220] shadow-sm' : 'text-[#64748B]'
            }`}
          >
            Monthly (${proMonthlyUsd})
          </button>
          <button
            type="button"
            onClick={() => setCycle('yearly')}
            className={`px-4 py-1.5 rounded-md text-[13px] font-medium cursor-pointer ${
              cycle === 'yearly' ? 'bg-white text-[#0B1220] shadow-sm' : 'text-[#64748B]'
            }`}
          >
            Yearly (${proYearlyUsd})
          </button>
        </div>
      </div>

      {me?.isFounderCeo && (
        <div className="p-4 rounded-xl bg-[#0B1220] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Crown className="w-5 h-5 text-[#93C5FD] shrink-0" />
            <div className="text-[13.5px]">
              <strong>{me.founderTitle} of NEXORA</strong> — Your account holds permanent
              administrative access and full Pro capabilities regardless of subscription status.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ceo')}
            className="px-4 py-2 rounded-lg bg-white text-[#0B1220] text-[12.5px] font-semibold cursor-pointer shrink-0"
          >
            Open CEO Control Center
          </button>
        </div>
      )}

      {verifyNotice && (
        <div
          role={verifyNotice.tone === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-xl border text-[13.5px] flex items-start gap-2.5 ${
            verifyNotice.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : verifyNotice.tone === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
          }`}
        >
          {verifyNotice.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{verifyNotice.text}</span>
        </div>
      )}

      {/* Side-by-Side Free vs Pro Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[20px] font-bold text-[#0B1220]">
                {freePlan?.name || 'Free'}
              </h3>
              {!isProActive && (
                <span className="text-[12px] font-semibold text-[#475569]">Current Plan</span>
              )}
            </div>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="font-display text-[36px] font-bold text-[#0B1220]">$0</span>
              <span className="text-[13px] text-[#64748B]">/ month</span>
            </div>
            <p className="text-[13.5px] text-[#475569]">
              {freePlan?.tagline || 'Core AI chat, visual builders, and arcade access.'}
            </p>
            <ul className="space-y-2 text-[13px] text-[#334155] pt-2">
              {(freePlan?.highlights ?? [
                'Basic AI Chat & specialized agents',
                'Visual Website Builder & basic studio',
                'Website Scanner daily allowance',
                'Arcade Games Collection',
              ]).map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          {isProActive && !me?.isFounderCeo && (
            <div>
              {confirmDowngrade ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={downgrading}
                    onClick={() => void handleDowngrade()}
                    className="flex-1 h-10 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {downgrading ? 'Downgrading...' : 'Confirm Downgrade'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDowngrade(false)}
                    className="h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13px] text-[#334155] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDowngrade(true)}
                  className="w-full h-10 rounded-lg border border-[#CBD5E1] hover:bg-[#F6F8FC] text-[13px] font-semibold text-[#334155] cursor-pointer"
                >
                  Downgrade to Free
                </button>
              )}
            </div>
          )}
        </div>

        <div className="bg-[#0B1220] text-white border border-[#1E3A8A] rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[20px] font-bold">
                {proPlan?.name || 'Pro'}
              </h3>
              {isProActive && (
                <span className="text-[12px] font-semibold text-[#93C5FD]">
                  {me?.isFounderCeo ? 'Founder Access' : 'Active'}
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="font-display text-[36px] font-bold">
                ${cycle === 'yearly' ? proYearlyUsd : proMonthlyUsd}
              </span>
              <span className="text-[13px] text-[#94A3B8]">
                / {cycle === 'yearly' ? 'year' : 'month'}
              </span>
            </div>
            <p className="text-[13.5px] text-[#CBD5E1]">
              {proPlan?.tagline ||
                'Full engineering suite, collaboration, AI Game Studio, and universal exports.'}
            </p>
            <ul className="space-y-2 text-[13px] text-[#E2E8F0] pt-2">
              {(proPlan?.highlights ?? [
                'Full AI Reverse Engineer & Design-to-Code AI',
                'Smart Database & Team Workspace',
                'Advanced AI Project Guardian',
                'Full AI Game Studio & advanced exports',
              ]).map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="text-[12px] text-[#94A3B8] tabular-nums">
            PKR option: PKR{' '}
            {(cycle === 'yearly' ? proYearlyPkr : proMonthlyPkr).toLocaleString()} /{' '}
            {cycle === 'yearly' ? 'year' : 'month'}
          </div>
        </div>
      </div>

      {/* Live Plan Comparison Matrix */}
      <div className="overflow-x-auto bg-white border border-[#E2E8F2] rounded-xl">
        <table className="w-full min-w-[560px] text-left border-collapse text-[13.5px]">
          <thead>
            <tr className="bg-[#F6F8FC] border-b border-[#E2E8F2]">
              <th className="px-5 py-3.5 font-semibold text-[#0B1220]">Capability</th>
              <th className="px-5 py-3.5 font-semibold text-[#0B1220]">Free ($0/mo)</th>
              <th className="px-5 py-3.5 font-semibold text-[#2563EB]">
                Pro ({cycle === 'yearly' ? `$${proYearlyUsd}/yr` : `$${proMonthlyUsd}/mo`})
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F8]">
            {(config?.features ?? []).map((f) => (
              <tr key={f.key}>
                <td className="px-5 py-3 text-[#0B1220] font-medium">{f.label}</td>
                <td className="px-5 py-3 text-[#475569]">
                  {!f.enabled ? 'Paused' : f.requiredPlan === 'free' ? 'Included' : 'Pro only'}
                </td>
                <td className="px-5 py-3 text-[#0B1220] font-medium">
                  {!f.enabled ? 'Paused' : 'Included'}
                </td>
              </tr>
            ))}
            <tr>
              <td className="px-5 py-3 text-[#0B1220] font-medium">AI Chat Daily Limit</td>
              <td className="px-5 py-3 text-[#475569] tabular-nums">
                {freePlan?.limits.aiChatDailyLimit ?? 25} / day
              </td>
              <td className="px-5 py-3 text-[#0B1220] font-medium tabular-nums">
                {proPlan?.limits.aiChatDailyLimit ?? 500} / day
              </td>
            </tr>
            <tr>
              <td className="px-5 py-3 text-[#0B1220] font-medium">Max Projects & Storage</td>
              <td className="px-5 py-3 text-[#475569] tabular-nums">
                {freePlan?.limits.maxProjects ?? 5} projects · {freePlan?.limits.maxStorageMb ?? 25} MB
              </td>
              <td className="px-5 py-3 text-[#0B1220] font-medium tabular-nums">
                {proPlan?.limits.maxProjects ?? 100} projects · {proPlan?.limits.maxStorageMb ?? 1024} MB
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Provider Selection & Checkout Prep */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
            Select Payment Provider
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PROVIDERS.map((item) => {
              const Icon = item.icon;
              const configured =
                providerSpecs.find((p) => p.id === item.id)?.configured ??
                health?.payments[item.id] ??
                false;
              const active = provider === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setProvider(item.id);
                    setResult(null);
                    setError('');
                  }}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#2563EB] bg-[#EFF6FF]'
                      : 'border-[#E2E8F2] bg-white hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <Icon className={`w-4 h-4 ${active ? 'text-[#2563EB]' : 'text-[#475569]'}`} />
                    <span
                      className={`text-[11px] font-mono ${
                        configured ? 'text-emerald-700' : 'text-[#64748B]'
                      }`}
                    >
                      {configured ? 'Configured' : 'Setup required'}
                    </span>
                  </div>
                  <div className="font-display text-[15px] font-semibold text-[#0B1220]">
                    {item.label}
                  </div>
                  <div className="text-[11.5px] text-[#2563EB] mt-0.5">{item.region}</div>
                  <p className="mt-2 text-[12px] text-[#475569] leading-relaxed">{item.detail}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="p-6 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] space-y-4">
            <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
              Checkout Summary
            </h3>
            <div className="flex justify-between text-[14px] pb-3 border-b border-[#E2E8F2]">
              <span className="text-[#475569]">NEXORA Pro ({cycle})</span>
              <span className="font-mono font-semibold text-[#0B1220] tabular-nums">
                {provider === 'jazzcash' || provider === 'easypaisa'
                  ? `PKR ${(cycle === 'yearly' ? proYearlyPkr : proMonthlyPkr).toLocaleString()}`
                  : `$${(cycle === 'yearly' ? proYearlyUsd : proMonthlyUsd).toFixed(2)} USD`}
              </span>
            </div>

            <div className="flex items-start gap-2 text-[12.5px] text-[#475569]">
              <ShieldCheck className="w-4 h-4 text-[#2563EB] mt-0.5 shrink-0" />
              <span>
                Subscriptions activate only after verified server-side provider confirmation and
                signed webhook checks. Secret keys stay strictly on the server.
              </span>
            </div>

            {activeProviderSpec && !activeProviderSpec.configured && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[12px] text-amber-900 space-y-1.5">
                <div className="font-semibold">Merchant credentials required</div>
                <p className="leading-relaxed">
                  Missing server environment variables:{' '}
                  <span className="font-mono">{activeProviderSpec.missingEnv.join(', ')}</span>.
                  Live payments remain disabled until approved credentials are added.
                </p>
                {webhookBaseUrl && (
                  <p className="font-mono text-[11px] text-amber-800 break-all">
                    Webhook: {webhookBaseUrl}
                    {activeProviderSpec.webhookPath}
                  </p>
                )}
              </div>
            )}

            {error && (
              <p role="alert" className="text-[12.5px] text-red-600">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={() => void handleCheckout()}
              disabled={loading}
              className="w-full h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Preparing secure checkout...</span>
                </>
              ) : (
                <>
                  <span>
                    {activeProviderSpec?.configured
                      ? 'Continue to Secure Checkout'
                      : 'Prepare Secure Checkout'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {result && (
              <div className="p-4 rounded-lg bg-white border border-[#BFDBFE] text-[12.5px] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0B1220]">{result.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-medium ${
                      STATUS_META[result.status]?.className ?? ''
                    }`}
                  >
                    {STATUS_META[result.status]?.label ?? result.status}
                  </span>
                </div>
                <p className="text-[#334155] leading-relaxed">{result.message}</p>
                <div className="font-mono text-[11px] text-[#64748B] space-y-0.5">
                  <div>Invoice ref: {result.invoiceNumber}</div>
                  {result.missingEnv.length > 0 && (
                    <div>Required env vars: {result.missingEnv.join(', ')}</div>
                  )}
                  <div className="break-all">Webhook URL: {result.webhookUrl}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Billing History & Downloadable Invoices */}
      {mergedOrders.length > 0 && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8F2] flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-[15px] font-semibold text-[#0B1220]">
              Billing History & Invoices
            </h3>
            <span className="text-[12px] text-[#64748B]">
              Downloadable receipts reflect real verified payment status
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#F6F8FC] border-b border-[#E2E8F2] text-[#475569]">
                  <th className="px-5 py-2.5 font-medium">Reference</th>
                  <th className="px-5 py-2.5 font-medium">Plan & Provider</th>
                  <th className="px-5 py-2.5 font-medium">Amount</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F8]">
                {mergedOrders.map((ord) => {
                  const badge = STATUS_META[ord.status] ?? STATUS_META.pending;
                  const canVerify =
                    ord.source === 'server' &&
                    (ord.status === 'awaiting_checkout' || ord.status === 'pending');

                  return (
                    <tr key={`${ord.source ?? 'ord'}-${ord.id}`}>
                      <td className="px-5 py-3">
                        <div className="font-mono text-[12px] text-[#0B1220]">
                          {ord.invoiceNumber || ord.id}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString() : '—'}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-medium text-[#0B1220] capitalize">
                          Pro ({ord.cycle})
                        </div>
                        <div className="text-[11.5px] text-[#64748B] capitalize">
                          {ord.provider}
                        </div>
                      </td>
                      <td className="px-5 py-3 font-mono text-[#0B1220] tabular-nums">
                        {formatOrderAmount(ord)}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {ord.failureReason && (
                          <div className="text-[11px] text-[#64748B] mt-1 max-w-[220px] truncate">
                            {ord.failureReason}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {canVerify && (
                            <button
                              type="button"
                              disabled={verifyingOrderId === ord.id}
                              onClick={() => void handleVerifyOrder(ord.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium text-[#0B1220] cursor-pointer disabled:opacity-60"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${
                                  verifyingOrderId === ord.id ? 'animate-spin' : ''
                                }`}
                              />
                              <span>Verify</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={downloadingOrderId === ord.id}
                            onClick={() => void handleDownloadInvoice(ord)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[12px] font-medium text-[#1D4ED8] cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              {ord.status === 'paid' ? 'Invoice' : 'Receipt'}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {persistenceNote && (
            <div className="px-5 py-3 border-t border-[#E2E8F2] bg-[#F6F8FC] text-[11.5px] text-[#64748B]">
              {persistenceNote}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
