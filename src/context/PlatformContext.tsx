import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import {
  fetchPlatformConfig,
  fetchPlatformMe,
  lockCeoSession,
} from '../lib/platformApi';
import type {
  FeatureKey,
  PlatformMeState,
  PlatformPublicConfig,
} from '../types/platform';

interface PlatformContextValue {
  config: PlatformPublicConfig | null;
  me: PlatformMeState | null;
  loading: boolean;
  ceoSessionToken: string;
  setCeoSessionToken: (token: string) => void;
  clearCeoSession: () => Promise<void>;
  refreshPlatform: () => Promise<void>;
  canAccessFeature: (key: FeatureKey) => boolean;
  getFeatureMeta: (key: FeatureKey) => PlatformPublicConfig['features'][number] | undefined;
}

const DEFAULT_ME: PlatformMeState = {
  uid: null,
  email: '',
  role: 'user',
  isFounderCeo: false,
  isAdmin: false,
  founderTitle: 'Founder & CEO',
  subscriptionPlan: 'free',
  effectivePlan: 'free',
  billingCycle: 'none',
  hasPermanentAdminAccess: false,
  manualOverrideActive: false,
  usageToday: { aiChat: 0, basicBuilder: 0, websiteScan: 0, advancedAi: 0 },
  limits: {
    aiChatDailyLimit: 25,
    basicBuilderDailyLimit: 5,
    websiteScanDailyLimit: 3,
    canvasSaveLimit: 3,
    maxProjects: 5,
    maxStorageMb: 25,
  },
  allowedFeatures: ['ai_chat', 'basic_builders', 'website_scanner', 'ai_canvas', 'presentations', 'brand_studio', 'live_translate', 'games_arcade'],
};

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [config, setConfig] = useState<PlatformPublicConfig | null>(null);
  const [me, setMe] = useState<PlatformMeState | null>(null);
  const [loading, setLoading] = useState(true);
  // Held strictly in React memory — never persisted in localStorage/sessionStorage
  const [ceoSessionToken, setCeoSessionToken] = useState('');

  const refreshPlatform = useCallback(async () => {
    try {
      const idToken = user ? await user.getIdToken().catch(() => undefined) : undefined;
      const [cfg, meState] = await Promise.all([
        fetchPlatformConfig().catch(() => null),
        fetchPlatformMe(idToken, profile?.displayName || user?.displayName || undefined).catch(() => null),
      ]);
      if (cfg) setConfig(cfg);
      if (meState) setMe(meState);
    } finally {
      setLoading(false);
    }
  }, [user, profile?.displayName]);

  useEffect(() => {
    void refreshPlatform();
  }, [refreshPlatform]);

  // Clear in-memory CEO session immediately on user change / sign-out
  useEffect(() => {
    if (!user) {
      setCeoSessionToken('');
    }
  }, [user]);

  const clearCeoSession = useCallback(async () => {
    const token = ceoSessionToken;
    setCeoSessionToken('');
    if (user && token) {
      const idToken = await user.getIdToken().catch(() => '');
      if (idToken) {
        await lockCeoSession(idToken, token);
      }
    }
  }, [user, ceoSessionToken]);

  const getFeatureMeta = useCallback(
    (key: FeatureKey) => config?.features.find((f) => f.key === key),
    [config]
  );

  const canAccessFeature = useCallback(
    (key: FeatureKey) => {
      const activeMe = me ?? DEFAULT_ME;
      if (activeMe.isFounderCeo || activeMe.isAdmin) return true;
      return activeMe.allowedFeatures.includes(key);
    },
    [me]
  );

  return (
    <PlatformContext.Provider
      value={{
        config,
        me: me ?? DEFAULT_ME,
        loading,
        ceoSessionToken,
        setCeoSessionToken,
        clearCeoSession,
        refreshPlatform,
        canAccessFeature,
        getFeatureMeta,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform(): PlatformContextValue {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used inside PlatformProvider');
  return ctx;
}
