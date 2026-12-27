import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getUserSettings, saveUserSettings } from '../lib/firestoreService';
import {
  DEFAULT_USER_SETTINGS,
  getFontCssFamily,
  getLanguageDir,
  mergeWithDefaultSettings,
} from '../lib/settingsDefaults';
import type { UserSettings } from '../types/platform';
import { useAuth } from './AuthContext';

const LOCAL_CACHE_PREFIX = 'nexora_settings_cache_v1:';

function readCachedSettings(key: string): UserSettings | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return mergeWithDefaultSettings(JSON.parse(raw) as Partial<UserSettings>);
  } catch {
    return null;
  }
}

function writeCachedSettings(key: string, settings: UserSettings): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

function computeEffectiveTheme(mode: UserSettings['theme']['mode']): 'light' | 'dark' {
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function hexToDarkenedAccent(hex: string): string {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  if (!Number.isFinite(n)) return '#1D4ED8';
  const r = Math.max(0, ((n >> 16) & 255) - 22);
  const g = Math.max(0, ((n >> 8) & 255) - 22);
  const b = Math.max(0, (n & 255) - 18);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function applyFavicon(dataUrl: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!dataUrl) {
    if (link && link.dataset.nexoraCustom === 'true') {
      link.remove();
    }
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.dataset.nexoraCustom = 'true';
  link.href = dataUrl;
}

function applySettingsToDocument(settings: UserSettings, effectiveTheme: 'light' | 'dark') {
  const root = document.documentElement;
  root.dataset.theme = effectiveTheme;
  root.dataset.density = settings.theme.density;
  root.dataset.radius = settings.theme.radius;
  root.dataset.highContrast = settings.accessibility.highContrast ? 'true' : 'false';
  root.dataset.reducedMotion = settings.accessibility.reducedMotion ? 'true' : 'false';
  root.dataset.keyboardNav = settings.accessibility.keyboardNavigation ? 'true' : 'false';

  root.lang = settings.region.language;
  root.dir = getLanguageDir(settings.region.language);

  const radiusMap: Record<UserSettings['theme']['radius'], { card: string; control: string }> = {
    sharp: { card: '2px', control: '2px' },
    soft: { card: '6px', control: '5px' },
    rounded: { card: '12px', control: '8px' },
    pill: { card: '20px', control: '999px' },
  };
  const r = radiusMap[settings.theme.radius];

  root.style.setProperty('--nexora-accent', settings.theme.accentColor);
  root.style.setProperty('--nexora-accent-hover', hexToDarkenedAccent(settings.theme.accentColor));
  root.style.setProperty(
    '--nexora-bg',
    effectiveTheme === 'dark' && settings.theme.backgroundColor.toUpperCase() === '#FFFFFF'
      ? '#0B1220'
      : settings.theme.backgroundColor
  );
  root.style.setProperty('--nexora-font-heading', getFontCssFamily(settings.typography.headingFont));
  root.style.setProperty('--nexora-font-body', getFontCssFamily(settings.typography.bodyFont));
  root.style.setProperty('--nexora-heading-size', `${settings.typography.headingSizePx}px`);
  root.style.setProperty('--nexora-body-size', `${settings.typography.bodySizePx}px`);
  root.style.setProperty('--nexora-heading-weight', settings.typography.headingWeight);
  root.style.setProperty('--nexora-body-weight', settings.typography.bodyWeight);
  root.style.setProperty('--nexora-heading-style', settings.typography.headingStyle);
  root.style.setProperty('--nexora-body-style', settings.typography.bodyStyle);
  root.style.setProperty('--nexora-radius-card', r.card);
  root.style.setProperty('--nexora-radius-control', r.control);
  root.style.fontSize = `${(settings.accessibility.textScale / 100) * 16}px`;

  applyFavicon(settings.branding.faviconDataUrl);
}

interface SettingsContextValue {
  savedSettings: UserSettings;
  settings: UserSettings;
  effectiveTheme: 'light' | 'dark';
  hasUnsavedChanges: boolean;
  loading: boolean;
  saving: boolean;
  syncMode: 'cloud' | 'local';
  updateDraft: (updater: (prev: UserSettings) => UserSettings) => void;
  saveDraft: () => Promise<{ savedToCloud: boolean }>;
  cancelDraft: () => void;
  resetDraftToDefaults: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { user, isVerified, authReady } = useAuth();
  const cacheKey = `${LOCAL_CACHE_PREFIX}${user?.uid ?? 'guest'}`;

  const [savedSettings, setSavedSettings] = useState<UserSettings>(() => {
    return readCachedSettings(`${LOCAL_CACHE_PREFIX}guest`) ?? mergeWithDefaultSettings();
  });
  const [draftSettings, setDraftSettings] = useState<UserSettings>(() => savedSettings);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Watch OS color scheme when mode === 'system'
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Load settings from Firestore for verified signed-in users, or cache for guest/unverified
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      const cached = readCachedSettings(cacheKey);
      if (cached && !cancelled) {
        setSavedSettings(cached);
        setDraftSettings(cached);
      } else if (!user && !cancelled) {
        const def = mergeWithDefaultSettings(DEFAULT_USER_SETTINGS);
        setSavedSettings(def);
        setDraftSettings(def);
      }

      if (user && isVerified) {
        setLoading(true);
        try {
          const remote = await getUserSettings(user.uid);
          if (!cancelled && remote) {
            setSavedSettings(remote);
            setDraftSettings(remote);
            writeCachedSettings(cacheKey, remote);
          }
        } catch (err) {
          console.error('Load settings error:', err);
        } finally {
          if (!cancelled) setLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isVerified, cacheKey]);

  const effectiveTheme = useMemo<'light' | 'dark'>(() => {
    if (draftSettings.theme.mode === 'system') return systemDark ? 'dark' : 'light';
    return computeEffectiveTheme(draftSettings.theme.mode);
  }, [draftSettings.theme.mode, systemDark]);

  // Apply live preview attributes & CSS variables immediately
  useEffect(() => {
    applySettingsToDocument(draftSettings, effectiveTheme);
  }, [draftSettings, effectiveTheme]);

  const hasUnsavedChanges = useMemo(() => {
    const strip = (s: UserSettings) => {
      const { updatedAt: _u, ...rest } = s;
      void _u;
      return JSON.stringify(rest);
    };
    return strip(draftSettings) !== strip(savedSettings);
  }, [draftSettings, savedSettings]);

  // Warn user before closing/refreshing tab with unsaved changes
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  const updateDraft = useCallback((updater: (prev: UserSettings) => UserSettings) => {
    setDraftSettings((prev) => updater(prev));
  }, []);

  const saveDraft = useCallback(async (): Promise<{ savedToCloud: boolean }> => {
    setSaving(true);
    try {
      let persisted: UserSettings = {
        ...draftSettings,
        updatedAt: new Date().toISOString(),
      };
      let savedToCloud = false;
      if (user && isVerified) {
        persisted = await saveUserSettings(user.uid, draftSettings);
        savedToCloud = true;
      }
      setSavedSettings(persisted);
      setDraftSettings(persisted);
      writeCachedSettings(cacheKey, persisted);
      return { savedToCloud };
    } finally {
      setSaving(false);
    }
  }, [draftSettings, user, isVerified, cacheKey]);

  const cancelDraft = useCallback(() => {
    setDraftSettings(savedSettings);
  }, [savedSettings]);

  const resetDraftToDefaults = useCallback(() => {
    setDraftSettings(mergeWithDefaultSettings(DEFAULT_USER_SETTINGS));
  }, []);

  const syncMode: 'cloud' | 'local' = user && isVerified ? 'cloud' : 'local';

  return (
    <SettingsContext.Provider
      value={{
        savedSettings,
        settings: draftSettings,
        effectiveTheme,
        hasUnsavedChanges,
        loading,
        saving,
        syncMode,
        updateDraft,
        saveDraft,
        cancelDraft,
        resetDraftToDefaults,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
