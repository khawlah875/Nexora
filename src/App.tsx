import { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkspaceShell } from './components/WorkspaceShell';
import { AuthProvider } from './context/AuthContext';
import { PlatformProvider } from './context/PlatformContext';
import { SettingsProvider } from './context/SettingsContext';
import { listProjectFiles } from './lib/firestoreService';
import { AssistantPage } from './pages/AssistantPage';
import { AuthPage } from './pages/AuthPage';
import { BillingPage } from './pages/BillingPage';
import { BrandStudioPage } from './pages/BrandStudioPage';
import { CanvasPage } from './pages/CanvasPage';
import { CeoControlCenterPage } from './pages/CeoControlCenterPage';
import { CodingWorkspacePage } from './pages/CodingWorkspacePage';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { DashboardPage } from './pages/DashboardPage';
import { DesignToCodePage } from './pages/DesignToCodePage';
import { DownloadCenterPage } from './pages/DownloadCenterPage';
import { EmeraldTrickPage } from './pages/EmeraldTrickPage';
import { GameStudioPage } from './pages/GameStudioPage';
import { LandingPage } from './pages/LandingPage';
import { LiveTranslatePage } from './pages/LiveTranslatePage';
import { MobileBuilderPage } from './pages/MobileBuilderPage';
import { PresentationMakerPage } from './pages/PresentationMakerPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProjectGuardianPage } from './pages/ProjectGuardianPage';
import { PublishedSitePage } from './pages/PublishedSitePage';
import { RelayDriftPage } from './pages/RelayDriftPage';
import { ReverseEngineerPage } from './pages/ReverseEngineerPage';
import { SettingsPage } from './pages/SettingsPage';
import { SmartDatabasePage } from './pages/SmartDatabasePage';
import { StudioPage } from './pages/StudioPage';
import { SunwardSpirePage } from './pages/SunwardSpirePage';
import { TeamWorkspacePage } from './pages/TeamWorkspacePage';
import { VisualBuilderPage } from './pages/VisualBuilderPage';
import { WebsiteScannerPage } from './pages/WebsiteScannerPage';
import type {
  AgentId,
  AppRoute,
  AttachmentPayload,
  NexoraProject,
  ProjectFile,
  ProjectType,
} from './types/platform';

const VALID_ROUTES: AppRoute[] = [
  'home',
  'auth',
  'dashboard',
  'command-center',
  'chat',
  'studio',
  'coder',
  'builder',
  'mobile',
  'scanner',
  'canvas',
  'guardian',
  'design-to-code',
  'reverse-engineer',
  'team',
  'presentations',
  'database',
  'games',
  'relay-drift',
  'sunward-spire',
  'emerald-trick',
  'live-translate',
  'brand',
  'downloads',
  'billing',
  'profile',
  'settings',
  'ceo',
  'site',
];

function parseHashRoute(): { route: AppRoute; slug?: string } {
  const cleaned = window.location.hash.replace(/^#\/?/, '');
  if (cleaned.startsWith('site/')) {
    return { route: 'site', slug: cleaned.slice(5).replace(/[^a-z0-9-]/g, '') };
  }
  const base = cleaned.split('?')[0].toLowerCase() as AppRoute;
  return { route: VALID_ROUTES.includes(base) ? base : 'home' };
}

const WORKSPACE_META: Record<
  Exclude<AppRoute, 'home' | 'auth' | 'site' | 'relay-drift' | 'sunward-spire' | 'emerald-trick'>,
  { title: string; subtitle: string }
> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Overview of your saved projects, chats, and published sites',
  },
  'command-center': {
    title: 'NEXORA Command Center',
    subtitle: 'Unified projects, global search, quick actions, folders, and activity hub',
  },
  chat: {
    title: 'Master AI Assistant',
    subtitle: 'Auto-routing across Web, App, Design, Writing, and Research agents',
  },
  studio: {
    title: 'AI Creation Studio',
    subtitle: 'Generate websites, design systems, documents, decks, and code',
  },
  coder: {
    title: 'Coding Workspace',
    subtitle: 'Multi-file editor, live preview, AI debugger, and ZIP export',
  },
  builder: {
    title: 'Visual Builder',
    subtitle: 'Prompt-based site generation and drag-and-drop block editing',
  },
  mobile: {
    title: 'Mobile App Builder',
    subtitle: 'Pro React Native + Expo creation, preview, and source export',
  },
  scanner: {
    title: 'AI Website Scanner',
    subtitle: 'Measured server/HTML checks separated from AI design & usability estimates',
  },
  canvas: {
    title: 'NEXORA AI Canvas',
    subtitle: 'Interactive mind maps, flowcharts, diagrams, notes, and AI layout assistance',
  },
  guardian: {
    title: 'AI Project Guardian',
    subtitle: 'Static & AI inspection for bugs, accessibility, code quality, and security risks',
  },
  'design-to-code': {
    title: 'Design-to-Code AI',
    subtitle: 'Convert uploaded design images or markup into responsive HTML/CSS/JS or React code',
  },
  'reverse-engineer': {
    title: 'NEXORA AI Reverse Engineer',
    subtitle: 'Analyze owned URLs or screenshots and generate editable clean-room frontends with live preview, ZIP & PDF docs',
  },
  team: {
    title: 'NEXORA Team Workspace',
    subtitle: 'Collaborative workspaces, single-use invites, RBAC roles, sharing, and comments',
  },
  presentations: {
    title: 'AI Presentation Maker',
    subtitle: 'Generate editable decks from prompts or documents with PPTX and PDF export',
  },
  database: {
    title: 'NEXORA Smart Database',
    subtitle: 'Visual schema design, AI suggestions, validation, SQL/Prisma export, and backups',
  },
  games: {
    title: 'NEXORA AI Game Studio',
    subtitle: 'Generate, customize, playtest, and export playable 2D HTML5 canvas games',
  },
  'live-translate': {
    title: 'Live Translation',
    subtitle: 'Real-time speech-to-speech translation powered by live audio streaming',
  },
  brand: {
    title: 'NEXORA AI Brand Studio',
    subtitle: 'Original geometric SVG logos, palettes, typography, guidelines, and social kits',
  },
  downloads: {
    title: 'Download Center',
    subtitle: 'View, filter, re-download, and manage exported files across all projects',
  },
  billing: {
    title: 'Plans & Billing',
    subtitle: 'Free & Pro subscriptions with Card, JazzCash, Easypaisa & International readiness',
  },
  profile: {
    title: 'Profile & Settings',
    subtitle: 'Account preferences and connected service readiness',
  },
  settings: {
    title: 'Settings & Personalization',
    subtitle: 'Branding, typography, theme, layout, language, accessibility, and security',
  },
  ceo: {
    title: 'CEO Control Center',
    subtitle: 'Private Founder & CEO administration, plans, roles, security, and platform analytics',
  },
};

function NexoraApp() {
  const [routeState, setRouteState] = useState<{ route: AppRoute; slug?: string }>(() =>
    parseHashRoute()
  );

  // Cross-workspace handoff state
  const [pendingPrompt, setPendingPrompt] = useState<{
    text: string;
    attachment?: AttachmentPayload;
    agentId?: AgentId;
  } | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(undefined);
  const [coderProject, setCoderProject] = useState<NexoraProject | null>(null);
  const [coderFiles, setCoderFiles] = useState<ProjectFile[]>([]);
  const [guardianProject, setGuardianProject] = useState<NexoraProject | null>(null);
  const [guardianFiles, setGuardianFiles] = useState<ProjectFile[]>([]);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [studioInitialType, setStudioInitialType] = useState<ProjectType | undefined>(undefined);
  const [studioLaunchKey, setStudioLaunchKey] = useState(0);

  useEffect(() => {
    const onHash = () => setRouteState(parseHashRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((route: AppRoute, slug?: string) => {
    const hash = route === 'home' ? '#/' : route === 'site' && slug ? `#/site/${slug}` : `#/${route}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    setRouteState({ route, slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleLaunchPrompt = (
    prompt: string,
    attachment?: AttachmentPayload,
    agentId?: AgentId
  ) => {
    setActiveConversationId(undefined);
    setPendingPrompt({ text: prompt, attachment, agentId });
    navigate('chat');
  };

  const handleOpenProjectInCoder = async (project: NexoraProject, preloadedFiles?: ProjectFile[]) => {
    setCoderProject(project);
    if (preloadedFiles && preloadedFiles.length > 0) {
      setCoderFiles(preloadedFiles);
    } else if (project.id && project.id !== 'unsaved-local' && project.id !== 'local') {
      try {
        const fetched = await listProjectFiles(project.id);
        setCoderFiles(fetched);
      } catch {
        setCoderFiles(
          project.previewHtml
            ? [
                {
                  id: 'index-fallback',
                  ownerId: project.ownerId,
                  projectId: project.id,
                  path: 'index.html',
                  language: 'html',
                  content: project.previewHtml,
                },
              ]
            : []
        );
      }
    }
    navigate('coder');
  };

  const handleOpenProjectInGuardian = async (project: NexoraProject, preloadedFiles?: ProjectFile[]) => {
    setGuardianProject(project);
    if (preloadedFiles && preloadedFiles.length > 0) {
      setGuardianFiles(preloadedFiles);
    } else if (project.id && project.id !== 'unsaved-local' && project.id !== 'local') {
      try {
        const fetched = await listProjectFiles(project.id);
        setGuardianFiles(
          fetched.length > 0
            ? fetched
            : project.previewHtml
              ? [
                  {
                    id: 'index-fallback',
                    ownerId: project.ownerId,
                    projectId: project.id,
                    path: 'index.html',
                    language: 'html',
                    content: project.previewHtml,
                  },
                ]
              : []
        );
      } catch {
        setGuardianFiles([]);
      }
    } else {
      setGuardianFiles([]);
    }
    navigate('guardian');
  };

  const handleOpenPublishedSite = (slug: string) => {
    navigate('site', slug);
  };

  const handleQuickCreate = useCallback(
    (route: AppRoute, studioType?: ProjectType) => {
      if (route === 'studio' && studioType) {
        setStudioInitialType(studioType);
        setStudioLaunchKey((k) => k + 1);
      }
      navigate(route);
    },
    [navigate]
  );

  if (routeState.route === 'site' && routeState.slug) {
    return (
      <PublishedSitePage
        slug={routeState.slug}
        onBackHome={() => navigate('home')}
      />
    );
  }

  if (routeState.route === 'home') {
    return (
      <LandingPage
        onNavigate={(next) => navigate(next)}
        onLaunchPrompt={handleLaunchPrompt}
      />
    );
  }

  if (routeState.route === 'auth') {
    return (
      <AuthPage
        onNavigate={(next) => navigate(next)}
        onAuthenticated={() => navigate('dashboard')}
      />
    );
  }

  if (routeState.route === 'relay-drift') {
    return <RelayDriftPage onExit={() => navigate('dashboard')} />;
  }

  if (routeState.route === 'sunward-spire') {
    return <SunwardSpirePage onExit={() => navigate('dashboard')} />;
  }

  if (routeState.route === 'emerald-trick') {
    return <EmeraldTrickPage onExit={() => navigate('dashboard')} />;
  }

  const wsRoute = routeState.route as Exclude<
    AppRoute,
    'home' | 'auth' | 'site' | 'relay-drift' | 'sunward-spire' | 'emerald-trick'
  >;
  const meta = WORKSPACE_META[wsRoute] ?? WORKSPACE_META.dashboard;

  return (
    <WorkspaceShell
      currentRoute={wsRoute}
      title={meta.title}
      subtitle={meta.subtitle}
      commandPaletteOpen={commandPaletteOpen}
      onSetCommandPaletteOpen={setCommandPaletteOpen}
      onNavigate={(next) => navigate(next)}
      onQuickCreate={handleQuickCreate}
      onOpenProject={(proj) => void handleOpenProjectInCoder(proj)}
      onOpenConversation={(convId) => {
        setActiveConversationId(convId);
        navigate('chat');
      }}
    >
      {wsRoute === 'command-center' && (
        <CommandCenterPage
          onNavigate={(next) => navigate(next)}
          onQuickCreate={handleQuickCreate}
          onOpenProjectInCoder={(proj) => void handleOpenProjectInCoder(proj)}
          onInspectProjectInGuardian={(proj) => void handleOpenProjectInGuardian(proj)}
          onOpenConversation={(convId) => {
            setActiveConversationId(convId);
            navigate('chat');
          }}
          onOpenPublishedSite={handleOpenPublishedSite}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        />
      )}

      {wsRoute === 'dashboard' && (
        <DashboardPage
          onNavigate={(next) => navigate(next)}
          onOpenProjectInCoder={(proj) => void handleOpenProjectInCoder(proj)}
          onInspectProjectInGuardian={(proj) => void handleOpenProjectInGuardian(proj)}
          onOpenConversation={(convId) => {
            setActiveConversationId(convId);
            navigate('chat');
          }}
          onOpenPublishedSite={handleOpenPublishedSite}
        />
      )}

      {wsRoute === 'chat' && (
        <AssistantPage
          initialPrompt={pendingPrompt?.text}
          initialAttachment={pendingPrompt?.attachment}
          initialAgent={pendingPrompt?.agentId}
          initialConversationId={activeConversationId}
          onConsumeInitialPrompt={() => setPendingPrompt(null)}
        />
      )}

      {wsRoute === 'studio' && (
        <StudioPage
          key={`studio-${studioLaunchKey}`}
          initialType={studioInitialType}
          onOpenInCoder={(proj, files) => void handleOpenProjectInCoder(proj, files)}
          onOpenPublishedSite={handleOpenPublishedSite}
        />
      )}

      {wsRoute === 'coder' && (
        <CodingWorkspacePage
          key={coderProject?.id ?? 'default-coder'}
          initialProject={coderProject}
          initialFiles={coderFiles}
          onOpenPublishedSite={handleOpenPublishedSite}
          onInspectInGuardian={(proj, files) => void handleOpenProjectInGuardian(proj, files)}
        />
      )}

      {wsRoute === 'builder' && (
        <VisualBuilderPage onOpenPublishedSite={handleOpenPublishedSite} />
      )}

      {wsRoute === 'scanner' && <WebsiteScannerPage />}

      {wsRoute === 'canvas' && <CanvasPage />}

      {wsRoute === 'guardian' && (
        <ProjectGuardianPage
          key={guardianProject?.id ?? 'default-guardian'}
          initialProject={guardianProject}
          initialFiles={guardianFiles}
          onOpenInCoder={(proj, files) => void handleOpenProjectInCoder(proj, files)}
        />
      )}

      {wsRoute === 'design-to-code' && (
        <DesignToCodePage
          onOpenInCoder={(proj, files) => void handleOpenProjectInCoder(proj, files)}
        />
      )}

      {wsRoute === 'reverse-engineer' && (
        <ReverseEngineerPage
          onOpenInCoder={(proj, files) => void handleOpenProjectInCoder(proj, files)}
          onOpenDownloads={() => navigate('downloads')}
        />
      )}

      {wsRoute === 'team' && <TeamWorkspacePage onNavigate={(next) => navigate(next)} />}

      {wsRoute === 'presentations' && <PresentationMakerPage />}

      {wsRoute === 'database' && <SmartDatabasePage />}

      {wsRoute === 'games' && <GameStudioPage />}

      {wsRoute === 'live-translate' && <LiveTranslatePage />}

      {wsRoute === 'brand' && <BrandStudioPage />}

      {wsRoute === 'mobile' && <MobileBuilderPage onNavigate={(next) => navigate(next)} />}

      {wsRoute === 'downloads' && <DownloadCenterPage onNavigate={(next) => navigate(next)} />}

      {wsRoute === 'billing' && <BillingPage onNavigate={(next) => navigate(next)} />}

      {wsRoute === 'profile' && <ProfilePage onNavigate={(next) => navigate(next)} />}

      {wsRoute === 'settings' && <SettingsPage onNavigate={(next) => navigate(next)} />}

      {wsRoute === 'ceo' && <CeoControlCenterPage onNavigate={(next) => navigate(next)} />}
    </WorkspaceShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <PlatformProvider>
          <SettingsProvider>
            <NexoraApp />
          </SettingsProvider>
        </PlatformProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
