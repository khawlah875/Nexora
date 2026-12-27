import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Bot,
  Code2,
  Command,
  CreditCard,
  Crosshair,
  Crown,
  Database,
  Download,
  Gamepad2,
  Home,
  Languages,
  LayoutDashboard,
  Layers,
  Layers3,
  LogOut,
  Megaphone,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Presentation,
  ScanSearch,
  Search,
  Settings,
  Shield,
  Smartphone,
  Spade,
  Sparkles,
  User,
  Users,
  Wand2,
  Workflow,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { useSettings } from '../context/SettingsContext';
import { getFriendlyAuthError } from '../lib/authUtils';
import { SHELL_COPY } from '../lib/settingsDefaults';
import type { AppRoute, NexoraProject, ProjectType } from '../types/platform';
import { CommandPalette } from './CommandPalette';
import { NexoraLogo } from './NexoraLogo';

interface WorkspaceShellProps {
  currentRoute: AppRoute;
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  commandPaletteOpen?: boolean;
  onSetCommandPaletteOpen?: (open: boolean) => void;
  onNavigate: (route: AppRoute) => void;
  onQuickCreate?: (route: AppRoute, studioType?: ProjectType) => void;
  onOpenProject?: (project: NexoraProject) => void;
  onOpenConversation?: (conversationId: string) => void;
  children: ReactNode;
}

const CONTENT_WIDTH_CLASSES = {
  narrow: 'max-w-[920px] mx-auto w-full',
  standard: 'w-full',
  wide: 'max-w-[1600px] mx-auto w-full',
  full: 'w-full',
};

export function WorkspaceShell({
  currentRoute,
  title,
  subtitle,
  headerAction,
  commandPaletteOpen,
  onSetCommandPaletteOpen,
  onNavigate,
  onQuickCreate,
  onOpenProject,
  onOpenConversation,
  children,
}: WorkspaceShellProps) {
  const { user, profile, isVerified, resendVerificationEmail, refreshAuthUser, logOut } = useAuth();
  const { config, me, canAccessFeature } = usePlatform();
  const { settings, hasUnsavedChanges, cancelDraft, updateDraft } = useSettings();
  const copy = SHELL_COPY[settings.region.language] ?? SHELL_COPY.en;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [internalPaletteOpen, setInternalPaletteOpen] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState<string>('');
  const [checkingVerification, setCheckingVerification] = useState(false);
  const [pendingNavRoute, setPendingNavRoute] = useState<AppRoute | null>(null);
  const [dismissedAnnouncementIds, setDismissedAnnouncementIds] = useState<string[]>([]);

  const isPaletteOpen = commandPaletteOpen ?? internalPaletteOpen;
  const setPaletteOpen = (next: boolean) => {
    if (onSetCommandPaletteOpen) {
      onSetCommandPaletteOpen(next);
    } else {
      setInternalPaletteOpen(next);
    }
  };

  const navItems: Array<{
    route: AppRoute;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: string;
  }> = [
    { route: 'command-center', label: 'Command Center', icon: Command },
    { route: 'dashboard', label: copy.dashboard, icon: LayoutDashboard },
    { route: 'chat', label: copy.assistant, icon: Bot },
    { route: 'studio', label: 'Creation Studio', icon: Sparkles },
    { route: 'coder', label: 'Coding Workspace', icon: Code2 },
    { route: 'builder', label: 'Visual Builder', icon: Layers },
    { route: 'design-to-code', label: 'Design-to-Code', icon: Wand2 },
    { route: 'reverse-engineer', label: 'Reverse Engineer', icon: Layers3 },
    { route: 'presentations', label: 'Presentations', icon: Presentation },
    { route: 'database', label: 'Smart Database', icon: Database },
    { route: 'games', label: 'Game Studio', icon: Gamepad2 },
    { route: 'relay-drift', label: 'Relay Drift', icon: Crosshair },
    { route: 'sunward-spire', label: 'Sunward Spire (3D)', icon: Plane },
    { route: 'emerald-trick', label: 'Emerald Trick', icon: Spade },
    { route: 'live-translate', label: 'Live Translation', icon: Languages },
    { route: 'brand', label: 'Brand Studio', icon: Palette },
    { route: 'team', label: 'Team Workspace', icon: Users },
    { route: 'canvas', label: 'AI Canvas', icon: Workflow },
    { route: 'scanner', label: 'AI Website Scanner', icon: ScanSearch },
    { route: 'guardian', label: 'Project Guardian', icon: Shield },
    { route: 'mobile', label: 'Mobile Builder', icon: Smartphone, badge: 'Pro' },
    { route: 'downloads', label: 'Downloads', icon: Download },
    { route: 'billing', label: copy.billing, icon: CreditCard },
    { route: 'profile', label: copy.profile, icon: User },
    { route: 'settings', label: copy.settings, icon: Settings },
  ];

  // Show CEO Control Center ONLY to the verified Founder & CEO account,
  // or to a verified signed-in account strictly while initial Founder setup is unclaimed.
  const showCeoNav = Boolean(
    me?.isFounderCeo || (user && isVerified && config && !config.founderConfigured)
  );
  if (showCeoNav) {
    navItems.push({
      route: 'ceo',
      label: me?.isFounderCeo ? 'CEO Control Center' : 'Founder Setup',
      icon: Crown,
    });
  }

  const activeAnnouncements = (config?.announcements ?? []).filter(
    (ann) => ann.published && !dismissedAnnouncementIds.includes(ann.id)
  );
  const isProPlan = me?.effectivePlan === 'pro' || canAccessFeature('reverse_engineer');

  // Keyboard shortcuts: Ctrl/Cmd + K opens Command Palette; Ctrl/Cmd + , opens Settings Center
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(!isPaletteOpen);
        return;
      }
      if (settings.accessibility.keyboardNavigation && (e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        onNavigate('settings');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleGo = (route: AppRoute) => {
    setSidebarOpen(false);
    if (currentRoute === 'settings' && hasUnsavedChanges && route !== 'settings') {
      setPendingNavRoute(route);
      return;
    }
    onNavigate(route);
  };

  const handleDiscardAndNavigate = () => {
    cancelDraft();
    const target = pendingNavRoute;
    setPendingNavRoute(null);
    if (target) onNavigate(target);
  };

  const handleResend = async () => {
    setVerificationFeedback('');
    try {
      await resendVerificationEmail();
      setVerificationSent(true);
      setVerificationFeedback('Verification email sent.');
    } catch (err) {
      setVerificationFeedback(getFriendlyAuthError(err));
    }
  };

  const handleCheckVerified = async () => {
    setVerificationFeedback('');
    setCheckingVerification(true);
    try {
      const verified = await refreshAuthUser();
      if (!verified) {
        setVerificationFeedback('Still pending — open the link in your email, then click again.');
      }
    } catch (err) {
      setVerificationFeedback(getFriendlyAuthError(err));
    } finally {
      setCheckingVerification(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut();
      onNavigate('home');
    } catch (err) {
      setVerificationFeedback(getFriendlyAuthError(err));
    }
  };

  const collapsed = settings.layout.sidebarCollapsed;
  const sidebarOnRight = settings.layout.sidebarPosition === 'right';

  const renderSidebar = (isMobile = false) => {
    const compact = !isMobile && collapsed;
    return (
      <div
        className={`flex flex-col h-full bg-[#F6F8FC] border-[#E2E8F2] ${
          sidebarOnRight && !isMobile ? 'border-l' : 'border-r'
        }`}
      >
        <div
          className={`h-[64px] flex items-center border-b border-[#E2E8F2] ${
            compact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleGo('home')}
            className="cursor-pointer min-w-0"
            title="Home"
          >
            <NexoraLogo size={26} showWordmark={!compact} />
          </button>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="p-1.5 rounded-md text-[#475569] hover:bg-[#EEF2F8] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                updateDraft((prev) => ({
                  ...prev,
                  layout: { ...prev.layout, sidebarCollapsed: !prev.layout.sidebarCollapsed },
                }))
              }
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`p-1.5 rounded-md text-[#64748B] hover:bg-[#EEF2F8] hover:text-[#0B1220] cursor-pointer ${
                compact ? 'hidden' : ''
              }`}
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {compact && (
          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() =>
                updateDraft((prev) => ({
                  ...prev,
                  layout: { ...prev.layout, sidebarCollapsed: false },
                }))
              }
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="p-2 rounded-md text-[#64748B] hover:bg-[#EEF2F8] hover:text-[#0B1220] cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1" aria-label="Workspace">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                title={compact ? item.label : undefined}
                onClick={() => handleGo(item.route)}
                className={`w-full flex items-center ${
                  compact ? 'justify-center px-2' : 'justify-between px-3'
                } gap-2 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-[#334155] hover:bg-[#EEF2F8] hover:text-[#0B1220]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                  {!compact && <span className="truncate">{item.label}</span>}
                </span>
                {!compact && item.badge && settings.layout.showSidebarBadges && (
                  <span
                    className={`text-[11px] font-mono ${
                      active ? 'text-blue-100' : 'text-[#2563EB]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-[#E2E8F2]">
            <button
              type="button"
              title={compact ? copy.backHome : undefined}
              onClick={() => handleGo('home')}
              className={`w-full flex items-center ${
                compact ? 'justify-center px-2' : 'gap-2.5 px-3'
              } py-2.5 rounded-lg text-[13.5px] text-[#64748B] hover:bg-[#EEF2F8] hover:text-[#0B1220] transition-colors cursor-pointer`}
            >
              <Home className="w-4 h-4 shrink-0" strokeWidth={1.8} />
              {!compact && <span>{copy.backHome}</span>}
            </button>
          </div>
        </nav>

        <div className="p-3 border-t border-[#E2E8F2]">
          {user ? (
            <div className="p-2.5 rounded-lg bg-white border border-[#E2E8F2]">
              <div className={`flex items-center gap-2.5 min-w-0 ${compact ? 'justify-center' : ''}`}>
                <div className="w-8 h-8 rounded-full bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center font-display text-xs font-semibold shrink-0">
                  {(profile?.displayName || user.displayName || user.email || 'U')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                {!compact && (
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-[#0B1220] truncate">
                      {profile?.displayName || user.displayName || 'Creator'}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      {me?.isFounderCeo
                        ? me.founderTitle || 'Founder & CEO'
                        : isProPlan
                          ? 'Pro Plan'
                          : 'Free Plan'}
                    </div>
                  </div>
                )}
              </div>
              {!compact && (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="mt-2.5 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md border border-[#E2E8F2] text-[12px] text-[#475569] hover:text-[#0B1220] hover:bg-[#F6F8FC] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{copy.signOut}</span>
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleGo('auth')}
              title={compact ? copy.signIn : undefined}
              className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white text-[13px] font-medium hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              {compact ? <User className="w-4 h-4 mx-auto" /> : copy.signIn}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className={`min-h-screen flex bg-white text-[#0B1220] ${
        sidebarOnRight ? 'lg:flex-row-reverse' : 'lg:flex-row'
      }`}
    >
      <a href="#nexora-main-content" className="nexora-skip-link">
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="absolute inset-0 bg-[#0B1220]/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full shadow-xl">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[64px] px-4 sm:px-6 bg-white/95 backdrop-blur-md border-b border-[#E2E8F2] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E2E8F2] text-[#0B1220] hover:bg-[#F6F8FC] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-[18px] font-semibold text-[#0B1220] truncate">
                {title}
              </h1>
              {subtitle && settings.layout.showHeaderSubtitles && (
                <p className="hidden sm:block text-[12px] text-[#64748B] truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title="Open Command Palette (Ctrl/Cmd + K)"
              aria-label="Open Command Palette"
              className="inline-flex items-center gap-2 h-9 px-2.5 sm:px-3 rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] text-[12.5px] text-[#475569] hover:text-[#1D4ED8] cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-[#2563EB]" />
              <span className="hidden md:inline">Search</span>
              <span className="hidden sm:inline font-mono text-[11px] text-[#64748B]">Ctrl+K</span>
            </button>
            {headerAction}
            {currentRoute !== 'settings' && (
              <button
                type="button"
                onClick={() => handleGo('settings')}
                title="Settings & Personalization (Ctrl/Cmd + ,)"
                aria-label="Open Settings"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E2E8F2] text-[#475569] hover:text-[#2563EB] hover:bg-[#F6F8FC] cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {user && !isVerified && (
          <div className="px-4 sm:px-6 py-3 bg-[#EFF6FF] border-b border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#1E3A8A]">
            <div className="min-w-0">
              <span>
                Verify your email ({user.email}) to unlock cloud project saving, synced settings,
                and persistent chat history.
              </span>
              {verificationFeedback && (
                <div className="text-[12px] text-[#1D4ED8] mt-0.5">{verificationFeedback}</div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleResend()}
                className="px-3 py-1 rounded-md border border-[#93C5FD] bg-white text-[#1D4ED8] text-[12px] font-medium hover:bg-[#DBEAFE] cursor-pointer"
              >
                {verificationSent ? 'Sent Again' : 'Resend Email'}
              </button>
              <button
                type="button"
                disabled={checkingVerification}
                onClick={() => void handleCheckVerified()}
                className="px-3 py-1 rounded-md bg-[#2563EB] text-white text-[12px] font-medium hover:bg-[#1D4ED8] cursor-pointer disabled:opacity-60"
              >
                {checkingVerification ? 'Checking...' : 'I Have Verified'}
              </button>
            </div>
          </div>
        )}

        {config?.system.maintenanceEnabled && config.system.maintenanceBanner && (
          <div className="px-4 sm:px-6 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2.5 text-[13px] text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span className="font-medium">{config.system.maintenanceBanner}</span>
          </div>
        )}

        {activeAnnouncements.map((ann) => {
          const styleClass =
            ann.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : ann.tone === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]';
          return (
            <div
              key={ann.id}
              className={`px-4 sm:px-6 py-2.5 border-b flex items-start justify-between gap-3 text-[13px] ${styleClass}`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Megaphone className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-semibold">{ann.title}</span>
                  {ann.message ? <span className="ml-2 opacity-90">{ann.message}</span> : null}
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss announcement"
                onClick={() =>
                  setDismissedAnnouncementIds((prev) => [...prev, ann.id])
                }
                className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}

        <main
          id="nexora-main-content"
          tabIndex={-1}
          className={`flex-1 min-w-0 ${CONTENT_WIDTH_CLASSES[settings.layout.contentWidth]}`}
        >
          {children}
        </main>
      </div>

      {/* Unsaved Changes Navigation Warning Modal */}
      {pendingNavRoute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/50 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[420px] bg-white border border-[#E2E8F2] rounded-xl p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-[17px] font-semibold text-[#0B1220]">
                  Unsaved changes
                </h2>
                <p className="text-[13px] text-[#64748B] mt-1">
                  You have unsaved personalization changes. Discard them and leave Settings?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingNavRoute(null)}
                className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium text-[#334155] hover:bg-[#F6F8FC] cursor-pointer"
              >
                Stay in Settings
              </button>
              <button
                type="button"
                onClick={handleDiscardAndNavigate}
                className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold cursor-pointer"
              >
                Discard & Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette
        open={isPaletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={handleGo}
        onQuickCreate={onQuickCreate}
        onOpenProject={onOpenProject}
        onOpenConversation={onOpenConversation}
      />
    </div>
  );
}
