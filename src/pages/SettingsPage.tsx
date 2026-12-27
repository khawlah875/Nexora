import { useRef, useState, type ChangeEvent } from 'react';
import {
  Accessibility,
  AlertCircle,
  Check,
  Cloud,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Layout,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { NexoraLogo } from '../components/NexoraLogo';
import { AccountSecuritySection } from '../components/settings/AccountSecuritySection';
import { useSettings } from '../context/SettingsContext';
import {
  ACCENT_SWATCHES,
  BACKGROUND_SWATCHES,
  CURRENCY_OPTIONS,
  DEFAULT_NEXORA_WORDMARK,
  FONT_OPTIONS,
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS,
  formatRegionalCurrency,
  formatRegionalDate,
  formatRegionalTime,
  getFontCssFamily,
  processBrandingImageUpload,
} from '../lib/settingsDefaults';
import type {
  AppRoute,
  BorderRadiusPreset,
  ContentWidthPreset,
  CurrencyCode,
  DashboardLayoutMode,
  DateFormatPreset,
  FontStylePreset,
  FontWeightPreset,
  InterfaceDensity,
  SavedThemePreset,
  SupportedLanguage,
  ThemeMode,
  TimeFormatPreset,
} from '../types/platform';

interface SettingsPageProps {
  onNavigate: (route: AppRoute) => void;
}

type SettingsTabId =
  | 'branding'
  | 'typography'
  | 'theme'
  | 'layout'
  | 'region'
  | 'accessibility'
  | 'account';

const TABS: Array<{ id: SettingsTabId; label: string; icon: typeof Palette }> = [
  { id: 'branding', label: 'Logo & Branding', icon: ImageIcon },
  { id: 'typography', label: 'Typography', icon: Type },
  { id: 'theme', label: 'Theme', icon: Palette },
  { id: 'layout', label: 'Layout', icon: Layout },
  { id: 'region', label: 'Language & Region', icon: Globe },
  { id: 'accessibility', label: 'Accessibility', icon: Accessibility },
  { id: 'account', label: 'Account & Security', icon: Shield },
];

export function SettingsPage({ onNavigate }: SettingsPageProps) {
  const {
    settings,
    hasUnsavedChanges,
    loading,
    saving,
    syncMode,
    updateDraft,
    saveDraft,
    cancelDraft,
    resetDraftToDefaults,
  } = useSettings();

  const [activeTab, setActiveTab] = useState<SettingsTabId>('branding');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const [newThemeName, setNewThemeName] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const lightLogoRef = useRef<HTMLInputElement | null>(null);
  const darkLogoRef = useRef<HTMLInputElement | null>(null);
  const faviconRef = useRef<HTMLInputElement | null>(null);

  const handleSave = async () => {
    setFeedback(null);
    try {
      const res = await saveDraft();
      setFeedback({
        kind: 'success',
        text: res.savedToCloud
          ? 'Settings saved and synced to your account across devices.'
          : 'Settings saved on this browser. Sign in and verify email to sync across devices.',
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    }
  };

  const handleBrandUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    slot: 'lightLogoDataUrl' | 'darkLogoDataUrl' | 'faviconDataUrl'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback(null);
    try {
      const dataUrl = await processBrandingImageUpload(
        file,
        slot === 'faviconDataUrl' ? 'favicon' : 'logo'
      );
      updateDraft((prev) => ({
        ...prev,
        branding: { ...prev.branding, [slot]: dataUrl },
      }));
      setFeedback({
        kind: 'success',
        text: `Loaded ${file.name}. Click Save Changes to persist.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to process image.',
      });
    }
  };

  const handleSaveThemePreset = () => {
    const name = newThemeName.trim();
    if (!name) {
      setFeedback({ kind: 'error', text: 'Enter a name for your personalized theme.' });
      return;
    }
    if (settings.theme.savedThemes.length >= 10) {
      setFeedback({ kind: 'error', text: 'Maximum of 10 saved themes reached. Delete one first.' });
      return;
    }
    const preset: SavedThemePreset = {
      id: `thm-${Date.now().toString(36)}`,
      name: name.slice(0, 40),
      mode: settings.theme.mode,
      accentColor: settings.theme.accentColor,
      backgroundColor: settings.theme.backgroundColor,
      density: settings.theme.density,
      radius: settings.theme.radius,
    };
    updateDraft((prev) => ({
      ...prev,
      theme: { ...prev.theme, savedThemes: [preset, ...prev.theme.savedThemes] },
    }));
    setNewThemeName('');
    setFeedback({
      kind: 'success',
      text: `Added theme "${preset.name}". Click Save Changes to persist.`,
    });
  };

  const sampleNow = new Date();

  return (
    <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 space-y-6 animate-nexora-in">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[12.5px]">
          {syncMode === 'cloud' ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] font-medium">
              <Cloud className="w-3.5 h-3.5" />
              <span>Cloud-synced to your account</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F6F8FC] border border-[#E2E8F2] text-[#475569] font-medium">
              <HardDrive className="w-3.5 h-3.5" />
              <span>Browser preview (sign in to sync across devices)</span>
            </span>
          )}
          {loading && <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />}
        </div>

        <div className="flex items-center gap-2">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12.5px] font-medium text-[#475569] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[12px]">
              <span className="text-amber-800">Reset all?</span>
              <button
                type="button"
                onClick={() => {
                  resetDraftToDefaults();
                  setConfirmReset(false);
                  setFeedback({
                    kind: 'success',
                    text: 'Draft reset to NEXORA defaults. Click Save Changes to apply.',
                  });
                }}
                className="font-semibold text-amber-900 hover:underline cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-amber-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 px-4 py-3 rounded-lg border text-[13px] ${
            feedback.kind === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.kind === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Rail */}
        <nav
          aria-label="Settings sections"
          className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-[#334155] hover:bg-[#F6F8FC] hover:text-[#0B1220]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Settings Content */}
        <div className="lg:col-span-9 space-y-6">
          {/* 1. LOGO & BRANDING */}
          {activeTab === 'branding' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[18px] font-bold text-[#0B1220]">
                      Logo & Branding
                    </h2>
                    <p className="text-[12.5px] text-[#64748B]">
                      Upload PNG, SVG, JPG, or WEBP logos for light/dark themes and browser favicon.
                      SVGs are sanitized before saving.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((prev) => ({
                        ...prev,
                        branding: {
                          customWordmark: '',
                          lightLogoDataUrl: '',
                          darkLogoDataUrl: '',
                          faviconDataUrl: '',
                        },
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] font-medium text-[#334155] hover:bg-[#F6F8FC] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Default NEXORA</span>
                  </button>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
                    Brand wordmark text
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={settings.branding.customWordmark}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        branding: { ...prev.branding, customWordmark: e.target.value },
                      }))
                    }
                    placeholder={DEFAULT_NEXORA_WORDMARK}
                    className="w-full max-w-[360px] h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(
                    [
                      {
                        slot: 'lightLogoDataUrl' as const,
                        label: 'Light Mode Logo',
                        desc: 'Shown on white/light surfaces',
                        ref: lightLogoRef,
                        bg: 'bg-white',
                      },
                      {
                        slot: 'darkLogoDataUrl' as const,
                        label: 'Dark Mode Logo',
                        desc: 'Shown on dark navy surfaces',
                        ref: darkLogoRef,
                        bg: 'bg-[#0B1220]',
                      },
                      {
                        slot: 'faviconDataUrl' as const,
                        label: 'Browser Favicon',
                        desc: 'Tab icon (64×64 recommended)',
                        ref: faviconRef,
                        bg: 'bg-[#F6F8FC]',
                      },
                    ] as const
                  ).map((item) => {
                    const value = settings.branding[item.slot];
                    return (
                      <div
                        key={item.slot}
                        className="border border-[#E2E8F2] rounded-xl p-4 space-y-3 bg-[#F6F8FC]/50"
                      >
                        <div>
                          <div className="text-[13px] font-semibold text-[#0B1220]">{item.label}</div>
                          <div className="text-[11.5px] text-[#64748B]">{item.desc}</div>
                        </div>
                        <div
                          className={`h-24 rounded-lg border border-[#E2E8F2] flex items-center justify-center p-3 ${item.bg}`}
                        >
                          {value ? (
                            <img
                              src={value}
                              alt={item.label}
                              className="max-h-16 max-w-full object-contain"
                            />
                          ) : (
                            <span className="text-[11.5px] text-[#94A3B8]">Using default</span>
                          )}
                        </div>
                        <input
                          ref={item.ref}
                          type="file"
                          accept="image/png,image/svg+xml,image/jpeg,image/webp"
                          onChange={(e) => void handleBrandUpload(e, item.slot)}
                          className="hidden"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => item.ref.current?.click()}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                            <span>{value ? 'Replace' : 'Upload'}</span>
                          </button>
                          {value && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((prev) => ({
                                  ...prev,
                                  branding: { ...prev.branding, [item.slot]: '' },
                                }))
                              }
                              aria-label={`Remove ${item.label}`}
                              className="p-1.5 rounded-lg border border-[#E2E8F2] bg-white text-[#64748B] hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Live Brand Placement Preview */}
              <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-3">
                <div className="text-[12.5px] font-semibold text-[#64748B] uppercase tracking-wide">
                  Live Preview Across Light & Dark Surfaces
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-5 rounded-xl bg-white border border-[#E2E8F2] flex items-center justify-between">
                    <NexoraLogo size={28} variant="light" />
                    <span className="text-[11px] font-mono text-[#64748B]">Sidebar / Light</span>
                  </div>
                  <div className="p-5 rounded-xl bg-[#0B1220] border border-[#1E293B] flex items-center justify-between">
                    <NexoraLogo size={28} variant="dark" />
                    <span className="text-[11px] font-mono text-slate-400">Navigation / Dark</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. TYPOGRAPHY */}
          {activeTab === 'typography' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-5">
                <div>
                  <h2 className="font-display text-[18px] font-bold text-[#0B1220]">Typography</h2>
                  <p className="text-[12.5px] text-[#64748B]">
                    Configure heading and body font families, sizes, weights, and styles separately.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Heading */}
                  <div className="p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] space-y-3">
                    <div className="text-[13.5px] font-semibold text-[#0B1220]">Headings</div>
                    <select
                      value={settings.typography.headingFont}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, headingFont: e.target.value },
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13px]"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <div>
                      <label className="block text-[12px] text-[#475569] mb-1">
                        Size ({settings.typography.headingSizePx}px)
                      </label>
                      <input
                        type="range"
                        min={18}
                        max={42}
                        value={settings.typography.headingSizePx}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            typography: { ...prev.typography, headingSizePx: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={settings.typography.headingWeight}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            typography: {
                              ...prev.typography,
                              headingWeight: e.target.value as FontWeightPreset,
                            },
                          }))
                        }
                        className="h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[12.5px]"
                      >
                        <option value="400">Regular (400)</option>
                        <option value="500">Medium (500)</option>
                        <option value="600">Semibold (600)</option>
                        <option value="700">Bold (700)</option>
                      </select>
                      <select
                        value={settings.typography.headingStyle}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            typography: {
                              ...prev.typography,
                              headingStyle: e.target.value as FontStylePreset,
                            },
                          }))
                        }
                        className="h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[12.5px]"
                      >
                        <option value="normal">Normal</option>
                        <option value="italic">Italic</option>
                      </select>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] space-y-3">
                    <div className="text-[13.5px] font-semibold text-[#0B1220]">Body Text</div>
                    <select
                      value={settings.typography.bodyFont}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, bodyFont: e.target.value },
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13px]"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <div>
                      <label className="block text-[12px] text-[#475569] mb-1">
                        Size ({settings.typography.bodySizePx}px)
                      </label>
                      <input
                        type="range"
                        min={12}
                        max={20}
                        value={settings.typography.bodySizePx}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            typography: { ...prev.typography, bodySizePx: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={settings.typography.bodyWeight}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            typography: {
                              ...prev.typography,
                              bodyWeight: e.target.value as FontWeightPreset,
                            },
                          }))
                        }
                        className="h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[12.5px]"
                      >
                        <option value="400">Regular (400)</option>
                        <option value="500">Medium (500)</option>
                        <option value="600">Semibold (600)</option>
                        <option value="700">Bold (700)</option>
                      </select>
                      <select
                        value={settings.typography.bodyStyle}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            typography: {
                              ...prev.typography,
                              bodyStyle: e.target.value as FontStylePreset,
                            },
                          }))
                        }
                        className="h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[12.5px]"
                      >
                        <option value="normal">Normal</option>
                        <option value="italic">Italic</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Live Typography Specimen */}
                <div className="p-5 rounded-xl border border-[#E2E8F2] bg-[#F6F8FC]/60 space-y-2">
                  <div className="text-[11px] font-mono uppercase text-[#64748B]">
                    Live Typography Preview
                  </div>
                  <div
                    style={{
                      fontFamily: getFontCssFamily(settings.typography.headingFont),
                      fontSize: `${settings.typography.headingSizePx}px`,
                      fontWeight: settings.typography.headingWeight,
                      fontStyle: settings.typography.headingStyle,
                    }}
                    className="text-[#0B1220] leading-tight"
                  >
                    One Platform. Endless Possibilities.
                  </div>
                  <p
                    style={{
                      fontFamily: getFontCssFamily(settings.typography.bodyFont),
                      fontSize: `${settings.typography.bodySizePx}px`,
                      fontWeight: settings.typography.bodyWeight,
                      fontStyle: settings.typography.bodyStyle,
                    }}
                    className="text-[#334155] leading-relaxed"
                  >
                    This preview reflects your chosen heading and body typography live across
                    NEXORA workspaces, presentations, and documents.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 3. THEME CUSTOMIZATION */}
          {activeTab === 'theme' && (
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-5">
              <div>
                <h2 className="font-display text-[18px] font-bold text-[#0B1220]">
                  Theme Customization
                </h2>
                <p className="text-[12.5px] text-[#64748B]">
                  Choose light, dark, or system theme, adjust accent/background colors, density, and
                  corner radius, and save favorite presets.
                </p>
              </div>

              {/* Mode */}
              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-2">
                  Appearance Mode
                </label>
                <div className="grid grid-cols-3 gap-3 max-w-[420px]">
                  {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, mode },
                        }))
                      }
                      className={`py-2.5 rounded-lg border text-[13px] font-medium capitalize cursor-pointer ${
                        settings.theme.mode === mode
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-[#F6F8FC] text-[#334155] border-[#E2E8F2]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Colors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] space-y-2.5">
                  <div className="text-[13px] font-semibold text-[#0B1220]">Accent Color</div>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      value={settings.theme.accentColor}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, accentColor: e.target.value },
                        }))
                      }
                      className="w-10 h-10 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="font-mono text-[13px] text-[#334155]">
                      {settings.theme.accentColor}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ACCENT_SWATCHES.map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            theme: { ...prev.theme, accentColor: s.hex },
                          }))
                        }
                        title={s.name}
                        className="w-6 h-6 rounded-full border border-black/15 cursor-pointer"
                        style={{ backgroundColor: s.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] space-y-2.5">
                  <div className="text-[13px] font-semibold text-[#0B1220]">Background Color</div>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      value={settings.theme.backgroundColor}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, backgroundColor: e.target.value },
                        }))
                      }
                      className="w-10 h-10 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="font-mono text-[13px] text-[#334155]">
                      {settings.theme.backgroundColor}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {BACKGROUND_SWATCHES.map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            theme: { ...prev.theme, backgroundColor: s.hex },
                          }))
                        }
                        title={s.name}
                        className="w-6 h-6 rounded-full border border-black/20 cursor-pointer"
                        style={{ backgroundColor: s.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Density & Radius */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#334155] mb-2">
                    Interface Density
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['compact', 'comfortable', 'spacious'] as InterfaceDensity[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({ ...prev, theme: { ...prev.theme, density: d } }))
                        }
                        className={`py-2 rounded-lg border text-[12.5px] capitalize cursor-pointer ${
                          settings.theme.density === d
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-[#F6F8FC] text-[#334155] border-[#E2E8F2]'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[12.5px] font-semibold text-[#334155] mb-2">
                    Border Radius
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['sharp', 'soft', 'rounded', 'pill'] as BorderRadiusPreset[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({ ...prev, theme: { ...prev.theme, radius: r } }))
                        }
                        className={`py-2 rounded-lg border text-[12px] capitalize cursor-pointer ${
                          settings.theme.radius === r
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-[#F6F8FC] text-[#334155] border-[#E2E8F2]'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Save Personalized Theme */}
              <div className="pt-4 border-t border-[#EEF2F8] space-y-3">
                <div className="text-[13px] font-semibold text-[#0B1220]">
                  Saved Personalized Themes ({settings.theme.savedThemes.length}/10)
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={newThemeName}
                    onChange={(e) => setNewThemeName(e.target.value)}
                    placeholder="Preset name (e.g. Midnight Focus)"
                    maxLength={40}
                    className="flex-1 min-w-[200px] h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveThemePreset}
                    className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-[12.5px] font-semibold cursor-pointer"
                  >
                    Save Current Theme
                  </button>
                </div>
                {settings.theme.savedThemes.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {settings.theme.savedThemes.map((preset) => (
                      <div
                        key={preset.id}
                        className="p-3 rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              theme: {
                                ...prev.theme,
                                mode: preset.mode,
                                accentColor: preset.accentColor,
                                backgroundColor: preset.backgroundColor,
                                density: preset.density,
                                radius: preset.radius,
                              },
                            }))
                          }
                          className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                        >
                          <span
                            className="w-5 h-5 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: preset.accentColor }}
                          />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-semibold text-[#0B1220] truncate">
                              {preset.name}
                            </div>
                            <div className="text-[10.5px] text-[#64748B] capitalize">
                              {preset.mode} · {preset.radius}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${preset.name}`}
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              theme: {
                                ...prev.theme,
                                savedThemes: prev.theme.savedThemes.filter((t) => t.id !== preset.id),
                              },
                            }))
                          }
                          className="p-1 text-[#94A3B8] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. LAYOUT */}
          {activeTab === 'layout' && (
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-5">
              <div>
                <h2 className="font-display text-[18px] font-bold text-[#0B1220]">Layout</h2>
                <p className="text-[12.5px] text-[#64748B]">
                  Adjust sidebar placement, collapsed rail, dashboard view style, content width, and
                  visible interface elements.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-semibold text-[#334155] mb-2">
                    Sidebar Position
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['left', 'right'] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            layout: { ...prev.layout, sidebarPosition: pos },
                          }))
                        }
                        className={`py-2 rounded-lg border text-[13px] capitalize cursor-pointer ${
                          settings.layout.sidebarPosition === pos
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-[#F6F8FC] text-[#334155] border-[#E2E8F2]'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[12.5px] font-semibold text-[#334155] mb-2">
                    Dashboard Modules Layout
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['grid', 'compact', 'list'] as DashboardLayoutMode[]).map((ly) => (
                      <button
                        key={ly}
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            layout: { ...prev.layout, dashboardLayout: ly },
                          }))
                        }
                        className={`py-2 rounded-lg border text-[12.5px] capitalize cursor-pointer ${
                          settings.layout.dashboardLayout === ly
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-[#F6F8FC] text-[#334155] border-[#E2E8F2]'
                        }`}
                      >
                        {ly}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-2">
                  Content Width
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['narrow', 'standard', 'wide', 'full'] as ContentWidthPreset[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          layout: { ...prev.layout, contentWidth: w },
                        }))
                      }
                      className={`py-2 rounded-lg border text-[12.5px] capitalize cursor-pointer ${
                        settings.layout.contentWidth === w
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-[#F6F8FC] text-[#334155] border-[#E2E8F2]'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#EEF2F8] pt-2">
                {(
                  [
                    {
                      key: 'sidebarCollapsed',
                      label: 'Collapse desktop sidebar',
                      desc: 'Show compact icon-only navigation rail on larger screens',
                    },
                    {
                      key: 'showWelcomeBanner',
                      label: 'Show dashboard welcome header',
                      desc: 'Display logo, greeting, and quick create buttons on Dashboard',
                    },
                    {
                      key: 'showDashboardMetrics',
                      label: 'Show dashboard metrics row',
                      desc: 'Display project, site, conversation, and plan counts',
                    },
                    {
                      key: 'showHeaderSubtitles',
                      label: 'Show header subtitles',
                      desc: 'Display descriptive subtitles beneath workspace page titles',
                    },
                    {
                      key: 'showSidebarBadges',
                      label: 'Show plan badges (Pro)',
                      desc: 'Highlight Pro feature indicators in navigation and dashboard cards',
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="py-3 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <div className="text-[13.5px] font-medium text-[#0B1220]">{item.label}</div>
                      <div className="text-[12px] text-[#64748B]">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.layout[item.key]}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          layout: { ...prev.layout, [item.key]: e.target.checked },
                        }))
                      }
                      className="w-4 h-4 accent-[#2563EB] shrink-0"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 5. LANGUAGE & REGION */}
          {activeTab === 'region' && (
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-5">
              <div>
                <h2 className="font-display text-[18px] font-bold text-[#0B1220]">
                  Language & Region
                </h2>
                <p className="text-[12.5px] text-[#64748B]">
                  Selecting Arabic or Urdu switches navigation labels and page direction to RTL.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
                    Language
                  </label>
                  <select
                    value={settings.region.language}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        region: {
                          ...prev.region,
                          language: e.target.value as SupportedLanguage,
                        },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13.5px]"
                  >
                    {LANGUAGE_OPTIONS.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.nativeLabel} — {l.label} ({l.dir.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
                    Time Zone
                  </label>
                  <select
                    value={settings.region.timezone}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        region: { ...prev.region, timezone: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13.5px]"
                  >
                    {Array.from(
                      new Set([settings.region.timezone, ...TIMEZONE_OPTIONS])
                    ).map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
                    Date Format
                  </label>
                  <select
                    value={settings.region.dateFormat}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        region: {
                          ...prev.region,
                          dateFormat: e.target.value as DateFormatPreset,
                        },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13.5px]"
                  >
                    <option value="MMM D, YYYY">Dec 26, 2026</option>
                    <option value="MM/DD/YYYY">12/26/2026 (MM/DD/YYYY)</option>
                    <option value="DD/MM/YYYY">26/12/2026 (DD/MM/YYYY)</option>
                    <option value="YYYY-MM-DD">2026-12-26 (ISO)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
                    Time Format
                  </label>
                  <select
                    value={settings.region.timeFormat}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        region: {
                          ...prev.region,
                          timeFormat: e.target.value as TimeFormatPreset,
                        },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13.5px]"
                  >
                    <option value="12h">12-hour (AM / PM)</option>
                    <option value="24h">24-hour</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
                    Display Currency
                  </label>
                  <select
                    value={settings.region.currency}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        region: {
                          ...prev.region,
                          currency: e.target.value as CurrencyCode,
                        },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13.5px]"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live Format Preview */}
              <div className="p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="text-[11px] uppercase text-[#64748B]">Date Preview</div>
                  <div className="font-mono text-[14px] font-semibold text-[#0B1220] mt-0.5">
                    {formatRegionalDate(
                      sampleNow,
                      settings.region.dateFormat,
                      settings.region.timezone,
                      settings.region.language
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-[#64748B]">Time Preview</div>
                  <div className="font-mono text-[14px] font-semibold text-[#0B1220] mt-0.5">
                    {formatRegionalTime(
                      sampleNow,
                      settings.region.timeFormat,
                      settings.region.timezone,
                      settings.region.language
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-[#64748B]">Currency Preview</div>
                  <div className="font-mono text-[14px] font-semibold text-[#0B1220] mt-0.5">
                    {formatRegionalCurrency(19, settings.region.currency, settings.region.language)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. ACCESSIBILITY */}
          {activeTab === 'accessibility' && (
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-5">
              <div>
                <h2 className="font-display text-[18px] font-bold text-[#0B1220]">
                  Accessibility
                </h2>
                <p className="text-[12.5px] text-[#64748B]">
                  Tune text scaling, visual contrast, motion sensitivity, and keyboard focus cues.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] space-y-2">
                <div className="flex items-center justify-between text-[13px] font-semibold text-[#0B1220]">
                  <span>Text Scaling</span>
                  <span className="font-mono text-[#2563EB]">
                    {settings.accessibility.textScale}%
                  </span>
                </div>
                <input
                  type="range"
                  min={85}
                  max={135}
                  step={5}
                  value={settings.accessibility.textScale}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      accessibility: {
                        ...prev.accessibility,
                        textScale: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-[#2563EB]"
                />
                <div className="flex justify-between text-[11px] text-[#64748B]">
                  <span>85% Compact</span>
                  <span>100% Default</span>
                  <span>135% Large</span>
                </div>
              </div>

              <div className="divide-y divide-[#EEF2F8]">
                {(
                  [
                    {
                      key: 'highContrast',
                      label: 'High contrast mode',
                      desc: 'Strengthen borders, separators, and secondary text readability',
                    },
                    {
                      key: 'reducedMotion',
                      label: 'Reduced motion',
                      desc: 'Minimize animations, page fades, and transitions across NEXORA',
                    },
                    {
                      key: 'keyboardNavigation',
                      label: 'Enhanced keyboard navigation',
                      desc: 'Highlight focused elements clearly and enable Ctrl/Cmd + , shortcut for Settings',
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="py-3 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <div className="text-[13.5px] font-medium text-[#0B1220]">{item.label}</div>
                      <div className="text-[12px] text-[#64748B]">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.accessibility[item.key]}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          accessibility: {
                            ...prev.accessibility,
                            [item.key]: e.target.checked,
                          },
                        }))
                      }
                      className="w-4 h-4 accent-[#2563EB] shrink-0"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 7. ACCOUNT & SECURITY */}
          {activeTab === 'account' && <AccountSecuritySection onNavigate={onNavigate} />}
        </div>
      </div>

      {/* Sticky Save / Cancel Bar */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[780px] rounded-xl border px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3 transition-all ${
          hasUnsavedChanges
            ? 'bg-[#0B1220] border-[#2563EB] text-white'
            : 'bg-white border-[#E2E8F2] text-[#334155]'
        }`}
      >
        <div className="text-[13px] font-medium">
          {hasUnsavedChanges
            ? 'You have unsaved personalization changes (live preview active).'
            : 'All personalization settings are up to date.'}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!hasUnsavedChanges || saving}
            onClick={cancelDraft}
            className={`px-3.5 py-1.5 rounded-lg border text-[12.5px] font-medium disabled:opacity-45 cursor-pointer ${
              hasUnsavedChanges
                ? 'border-slate-500 text-slate-200 hover:bg-slate-800'
                : 'border-[#CBD5E1] text-[#64748B]'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!hasUnsavedChanges || saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12.5px] font-semibold disabled:opacity-45 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
