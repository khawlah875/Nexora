import type {
  CurrencyCode,
  DateFormatPreset,
  SupportedLanguage,
  TimeFormatPreset,
  UserSettings,
} from '../types/platform';

export const DEFAULT_NEXORA_WORDMARK = 'NEXORA';

export const FONT_OPTIONS: Array<{ value: string; label: string; cssFamily: string }> = [
  { value: 'Outfit', label: 'Outfit', cssFamily: '"Outfit", ui-sans-serif, system-ui, sans-serif' },
  {
    value: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans',
    cssFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  },
  { value: 'Inter', label: 'Inter', cssFamily: '"Inter", ui-sans-serif, system-ui, sans-serif' },
  {
    value: 'Space Grotesk',
    label: 'Space Grotesk',
    cssFamily: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
  },
  { value: 'DM Sans', label: 'DM Sans', cssFamily: '"DM Sans", ui-sans-serif, system-ui, sans-serif' },
  { value: 'Merriweather', label: 'Merriweather (Serif)', cssFamily: '"Merriweather", Georgia, serif' },
  { value: 'Lora', label: 'Lora (Serif)', cssFamily: '"Lora", Georgia, serif' },
  { value: 'System UI', label: 'System UI', cssFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif' },
];

export const LANGUAGE_OPTIONS: Array<{
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', dir: 'ltr' },
  { code: 'fr', label: 'French', nativeLabel: 'Français', dir: 'ltr' },
  { code: 'de', label: 'German', nativeLabel: 'Deutsch', dir: 'ltr' },
  { code: 'pt', label: 'Portuguese', nativeLabel: 'Português', dir: 'ltr' },
  { code: 'zh', label: 'Chinese', nativeLabel: '中文', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', dir: 'rtl' },
];

export const CURRENCY_OPTIONS: Array<{ code: CurrencyCode; label: string }> = [
  { code: 'USD', label: 'USD — US Dollar ($)' },
  { code: 'EUR', label: 'EUR — Euro (€)' },
  { code: 'GBP', label: 'GBP — British Pound (£)' },
  { code: 'PKR', label: 'PKR — Pakistani Rupee (Rs)' },
  { code: 'INR', label: 'INR — Indian Rupee (₹)' },
  { code: 'AED', label: 'AED — UAE Dirham (د.إ)' },
  { code: 'CAD', label: 'CAD — Canadian Dollar (C$)' },
];

export const TIMEZONE_OPTIONS: string[] = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Madrid',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney',
];

export const ACCENT_SWATCHES = [
  { name: 'Electric Blue', hex: '#2563EB' },
  { name: 'Deep Navy', hex: '#0B1220' },
  { name: 'Sky Cyan', hex: '#0284C7' },
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Teal', hex: '#0D9488' },
];

export const BACKGROUND_SWATCHES = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Ice Tint', hex: '#F6F8FC' },
  { name: 'Slate Mist', hex: '#F1F5F9' },
  { name: 'Warm Paper', hex: '#FAFAF9' },
  { name: 'Deep Navy', hex: '#0B1220' },
  { name: 'Midnight Slate', hex: '#0F172A' },
];

export const DEFAULT_USER_SETTINGS: UserSettings = {
  branding: {
    customWordmark: '',
    lightLogoDataUrl: '',
    darkLogoDataUrl: '',
    faviconDataUrl: '',
  },
  typography: {
    headingFont: 'Outfit',
    bodyFont: 'Plus Jakarta Sans',
    headingSizePx: 26,
    bodySizePx: 14,
    headingWeight: '700',
    bodyWeight: '400',
    headingStyle: 'normal',
    bodyStyle: 'normal',
  },
  theme: {
    mode: 'light',
    accentColor: '#2563EB',
    backgroundColor: '#FFFFFF',
    density: 'comfortable',
    radius: 'rounded',
    savedThemes: [],
  },
  layout: {
    sidebarPosition: 'left',
    sidebarCollapsed: false,
    dashboardLayout: 'grid',
    contentWidth: 'standard',
    showDashboardMetrics: true,
    showHeaderSubtitles: true,
    showSidebarBadges: true,
    showWelcomeBanner: true,
  },
  region: {
    language: 'en',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    dateFormat: 'MMM D, YYYY',
    timeFormat: '12h',
    currency: 'USD',
  },
  accessibility: {
    textScale: 100,
    highContrast: false,
    reducedMotion: false,
    keyboardNavigation: true,
  },
  notifications: {
    productUpdates: true,
    securityAlerts: true,
    projectActivity: true,
    billingReceipts: true,
    weeklyDigest: false,
  },
};

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function getFontCssFamily(fontName: string): string {
  const found = FONT_OPTIONS.find((f) => f.value === fontName);
  return found ? found.cssFamily : FONT_OPTIONS[1].cssFamily;
}

export function getLanguageDir(code: SupportedLanguage): 'ltr' | 'rtl' {
  return LANGUAGE_OPTIONS.find((l) => l.code === code)?.dir ?? 'ltr';
}

export const SHELL_COPY: Record<
  SupportedLanguage,
  {
    dashboard: string;
    assistant: string;
    settings: string;
    billing: string;
    profile: string;
    backHome: string;
    signOut: string;
    signIn: string;
  }
> = {
  en: {
    dashboard: 'Dashboard',
    assistant: 'AI Assistant',
    settings: 'Settings',
    billing: 'Plans & Billing',
    profile: 'Profile',
    backHome: 'Back to Home',
    signOut: 'Sign Out',
    signIn: 'Sign In to Save Work',
  },
  es: {
    dashboard: 'Panel',
    assistant: 'Asistente IA',
    settings: 'Configuración',
    billing: 'Planes y Facturación',
    profile: 'Perfil',
    backHome: 'Volver al Inicio',
    signOut: 'Cerrar Sesión',
    signIn: 'Inicia sesión',
  },
  fr: {
    dashboard: 'Tableau de bord',
    assistant: 'Assistant IA',
    settings: 'Paramètres',
    billing: 'Plans & Facturation',
    profile: 'Profil',
    backHome: 'Retour à l’accueil',
    signOut: 'Déconnexion',
    signIn: 'Se connecter',
  },
  de: {
    dashboard: 'Übersicht',
    assistant: 'KI-Assistent',
    settings: 'Einstellungen',
    billing: 'Tarife & Abrechnung',
    profile: 'Profil',
    backHome: 'Zur Startseite',
    signOut: 'Abmelden',
    signIn: 'Anmelden',
  },
  pt: {
    dashboard: 'Painel',
    assistant: 'Assistente IA',
    settings: 'Configurações',
    billing: 'Planos e Cobrança',
    profile: 'Perfil',
    backHome: 'Voltar ao Início',
    signOut: 'Sair',
    signIn: 'Entrar',
  },
  zh: {
    dashboard: '仪表板',
    assistant: 'AI 助手',
    settings: '设置',
    billing: '方案与账单',
    profile: '个人资料',
    backHome: '返回首页',
    signOut: '退出登录',
    signIn: '登录以保存',
  },
  ar: {
    dashboard: 'لوحة التحكم',
    assistant: 'المساعد الذكي',
    settings: 'الإعدادات',
    billing: 'الخطط والفواتير',
    profile: 'الملف الشخصي',
    backHome: 'العودة للرئيسية',
    signOut: 'تسجيل الخروج',
    signIn: 'تسجيل الدخول',
  },
  ur: {
    dashboard: 'ڈیش بورڈ',
    assistant: 'AI اسسٹنٹ',
    settings: 'ترتیبات',
    billing: 'پلانز اور بلنگ',
    profile: 'پروفائل',
    backHome: 'ہوم پر واپس جائیں',
    signOut: 'سائن آؤٹ',
    signIn: 'سائن ان کریں',
  },
};

export function mergeWithDefaultSettings(partial?: Partial<UserSettings> | null): UserSettings {
  if (!partial) {
    return JSON.parse(JSON.stringify(DEFAULT_USER_SETTINGS)) as UserSettings;
  }
  return {
    branding: { ...DEFAULT_USER_SETTINGS.branding, ...(partial.branding ?? {}) },
    typography: { ...DEFAULT_USER_SETTINGS.typography, ...(partial.typography ?? {}) },
    theme: {
      ...DEFAULT_USER_SETTINGS.theme,
      ...(partial.theme ?? {}),
      savedThemes: Array.isArray(partial.theme?.savedThemes)
        ? partial.theme.savedThemes.slice(0, 10)
        : [],
    },
    layout: { ...DEFAULT_USER_SETTINGS.layout, ...(partial.layout ?? {}) },
    region: { ...DEFAULT_USER_SETTINGS.region, ...(partial.region ?? {}) },
    accessibility: { ...DEFAULT_USER_SETTINGS.accessibility, ...(partial.accessibility ?? {}) },
    notifications: { ...DEFAULT_USER_SETTINGS.notifications, ...(partial.notifications ?? {}) },
    ...(partial.updatedAt ? { updatedAt: partial.updatedAt } : {}),
  };
}

export function formatRegionalDate(
  date: Date,
  dateFormat: DateFormatPreset,
  timeZone: string,
  locale: SupportedLanguage
): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';

    if (dateFormat === 'YYYY-MM-DD') return `${y}-${m}-${d}`;
    if (dateFormat === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
    if (dateFormat === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function formatRegionalTime(
  date: Date,
  timeFormat: TimeFormatPreset,
  timeZone: string,
  locale: SupportedLanguage
): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: timeFormat === '12h',
    }).format(date);
  } catch {
    return date.toTimeString().slice(0, 5);
  }
}

export function formatRegionalCurrency(
  amount: number,
  currency: CurrencyCode,
  locale: SupportedLanguage
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'PKR' || currency === 'INR' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/**
 * Sanitizes uploaded SVG branding files (strips scripts, event handlers, foreignObject, javascript: URLs)
 * and rejects oversized payloads so they remain safe static images within Firestore document limits.
 */
export function sanitizeBrandSvg(raw: string): string {
  const cleaned = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, '')
    .trim();
  if (!/<svg\b/i.test(cleaned)) {
    throw new Error('The uploaded SVG file does not contain a valid <svg> element.');
  }
  return cleaned;
}

const ALLOWED_BRAND_MIME = new Set([
  'image/png',
  'image/svg+xml',
  'image/jpeg',
  'image/webp',
]);

/**
 * Validates and converts an uploaded logo or favicon (PNG, SVG, JPG, WEBP)
 * into a safe, compact data URI suitable for live preview and Firestore sync.
 */
export async function processBrandingImageUpload(
  file: File,
  kind: 'logo' | 'favicon'
): Promise<string> {
  if (!ALLOWED_BRAND_MIME.has(file.type)) {
    throw new Error('Unsupported file type. Upload PNG, SVG, JPG, or WEBP.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Image file must be smaller than 2 MB.');
  }

  if (file.type === 'image/svg+xml') {
    const rawSvg = await file.text();
    const safeSvg = sanitizeBrandSvg(rawSvg);
    const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(safeSvg)}`;
    const maxLen = kind === 'favicon' ? 40000 : 80000;
    if (dataUrl.length > maxLen) {
      throw new Error('SVG is too large to sync to your account. Please simplify the vector file.');
    }
    return dataUrl;
  }

  // Resize raster images cleanly on an offscreen canvas so Firestore stays fast & compact
  const maxDim = kind === 'favicon' ? 64 : 256;
  const maxLen = kind === 'favicon' ? 40000 : 120000;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file could not be decoded as an image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable in this browser.'));
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const preferredMime = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
        let dataUrl = canvas.toDataURL(preferredMime, 0.85);
        if (dataUrl.length > maxLen) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        }
        if (dataUrl.length > maxLen) {
          dataUrl = canvas.toDataURL('image/png');
        }
        if (dataUrl.length > maxLen) {
          reject(new Error('Compressed image is still too large to sync. Try a simpler logo.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}

export function describeCurrentDevice(): { deviceLabel: string; browserLabel: string } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let deviceLabel = 'Desktop Browser';
  if (/iPhone/i.test(ua)) deviceLabel = 'iPhone';
  else if (/iPad/i.test(ua)) deviceLabel = 'iPad';
  else if (/Android/i.test(ua)) deviceLabel = 'Android Device';
  else if (/Macintosh|Mac OS X/i.test(ua)) deviceLabel = 'macOS Computer';
  else if (/Windows/i.test(ua)) deviceLabel = 'Windows PC';
  else if (/Linux/i.test(ua)) deviceLabel = 'Linux Computer';

  let browserLabel = 'Web Browser';
  if (/Edg\//i.test(ua)) browserLabel = 'Microsoft Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browserLabel = 'Google Chrome';
  else if (/Firefox\//i.test(ua)) browserLabel = 'Mozilla Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browserLabel = 'Safari';

  return { deviceLabel, browserLabel };
}
