import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Code2,
  Database,
  ExternalLink,
  Gamepad2,
  Layers,
  MessageSquare,
  Palette,
  Plus,
  Presentation,
  ScanSearch,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  Workflow,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { NexoraLogo } from '../components/NexoraLogo';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import {
  deleteProjectRecord,
  listProjectFiles,
  listUserConversations,
  listUserProjects,
} from '../lib/firestoreService';
import { NEXORA_MODULES } from '../lib/platformModules';
import type { AppRoute, ConversationThread, NexoraProject } from '../types/platform';

const MODULE_ICONS: Record<string, typeof Sparkles> = {
  studio: Sparkles,
  coder: Code2,
  builder: Layers,
  'design-to-code': Wand2,
  presentations: Presentation,
  database: Database,
  games: Gamepad2,
  brand: Palette,
  team: Users,
  canvas: Workflow,
  scanner: ScanSearch,
  guardian: Shield,
  mobile: Smartphone,
  chat: Bot,
};

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenProjectInCoder: (project: NexoraProject) => void;
  onInspectProjectInGuardian: (project: NexoraProject) => void;
  onOpenConversation: (conversationId: string) => void;
  onOpenPublishedSite: (slug: string) => void;
}

export function DashboardPage({
  onNavigate,
  onOpenProjectInCoder,
  onInspectProjectInGuardian,
  onOpenConversation,
  onOpenPublishedSite,
}: DashboardPageProps) {
  const { user, profile, isVerified } = useAuth();
  const { settings } = useSettings();
  const [projects, setProjects] = useState<NexoraProject[]>([]);
  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || !isVerified) {
      setProjects([]);
      setConversations([]);
      return;
    }

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [proj, convs] = await Promise.all([
          listUserProjects(user.uid),
          listUserConversations(user.uid),
        ]);
        if (!cancelled) {
          setProjects(proj);
          setConversations(convs);
        }
      } catch (error) {
        console.error('Dashboard fetch error:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [user, isVerified]);

  const handleDeleteProject = async (id: string) => {
    try {
      await deleteProjectRecord(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
    } catch (error) {
      console.error('Delete project failed:', error);
    }
  };

  const publishedCount = projects.filter((p) => p.status === 'published').length;

  const moduleGridClass =
    settings.layout.dashboardLayout === 'list'
      ? 'grid grid-cols-1 gap-2.5'
      : settings.layout.dashboardLayout === 'compact'
        ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3'
        : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4';

  return (
    <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-8 space-y-8 animate-nexora-in">
      {/* Welcome / Quick Actions */}
      {settings.layout.showWelcomeBanner && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <NexoraLogo size={24} className="mb-1" />
            <h2 className="font-display text-[26px] font-bold text-[#0B1220]">
              Welcome back{profile?.displayName ? `, ${profile.displayName.split(' ')[0]}` : ''}
            </h2>
            <p className="text-[14px] text-[#64748B]">
              {user
                ? 'Manage your saved creations, active AI conversations, and published websites.'
                : 'Sign in to save projects, sync chat history, and publish websites to the cloud.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('command-center')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#0B1220] text-[13px] font-medium cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#2563EB]" />
              <span>Command Center</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#0B1220] text-[13px] font-medium cursor-pointer"
            >
              <Bot className="w-4 h-4 text-[#2563EB]" />
              <span>New AI Chat</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Project</span>
            </button>
          </div>
        </div>
      )}

      {/* Metrics Row */}
      {settings.layout.showDashboardMetrics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Saved projects', value: String(projects.length) },
            { label: 'Published sites', value: String(publishedCount) },
            { label: 'AI conversations', value: String(conversations.length) },
            { label: 'Current plan', value: profile?.plan === 'pro' ? 'Pro' : 'Free' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-5 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2]"
            >
              <div className="font-display text-[28px] font-bold text-[#0B1220] tabular-nums">
                {stat.value}
              </div>
              <div className="mt-0.5 text-[12.5px] text-[#64748B]">{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Creation & Workspace Shortcuts */}
      <div className={moduleGridClass}>
        {NEXORA_MODULES.map((mod) => {
          const Icon = MODULE_ICONS[mod.key] ?? Sparkles;
          const isList = settings.layout.dashboardLayout === 'list';
          const isCompact = settings.layout.dashboardLayout === 'compact';
          return (
            <button
              key={mod.route}
              type="button"
              onClick={() => onNavigate(mod.route)}
              className={`nexora-card rounded-xl text-left cursor-pointer ${
                isList
                  ? 'px-4 py-3 flex items-center justify-between gap-4'
                  : isCompact
                    ? 'p-3.5'
                    : 'p-5'
              }`}
            >
              <div className={isList ? 'flex items-center gap-3 min-w-0' : ''}>
                <div className={`flex items-center justify-between gap-2 ${isList ? '' : 'mb-3'}`}>
                  <Icon className="w-5 h-5 text-[#2563EB] shrink-0" />
                  {!isList && mod.tier === 'pro' && settings.layout.showSidebarBadges && (
                    <span className="text-[10.5px] font-mono font-semibold text-[#2563EB]">
                      PRO
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-[15px] font-semibold text-[#0B1220] truncate">
                    {mod.title}
                  </div>
                  {!isCompact && (
                    <div className="text-[12.5px] text-[#64748B] mt-0.5 truncate">{mod.shortDesc}</div>
                  )}
                </div>
              </div>
              {isList && <ArrowRight className="w-4 h-4 text-[#64748B] shrink-0" />}
            </button>
          );
        })}
      </div>

      {/* Projects & Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F2] flex items-center justify-between">
            <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
              Saved Projects
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="text-[12.5px] font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
            >
              New Project
            </button>
          </div>

          {!user ? (
            <div className="p-10 text-center">
              <p className="text-[14px] text-[#475569]">Sign in to access your saved projects.</p>
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="mt-4 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-[13px] font-medium cursor-pointer"
              >
                Sign In
              </button>
            </div>
          ) : loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-12 rounded-lg bg-[#F6F8FC] animate-pulse" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-[14px] text-[#475569]">No saved projects yet.</p>
              <p className="mt-1 text-[13px] text-[#64748B]">
                Create your first website, document, presentation, or code workspace.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-[13px] font-medium cursor-pointer"
              >
                <span>Open Creation Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF2F8]">
              {projects.map((proj) => (
                <li
                  key={proj.id}
                  className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#F6F8FC]/60 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onOpenProjectInCoder(proj)}
                      className="font-display text-[15px] font-semibold text-[#0B1220] hover:text-[#2563EB] text-left truncate block max-w-full cursor-pointer"
                    >
                      {proj.title}
                    </button>
                    <div className="text-[12px] text-[#64748B] mt-0.5">
                      {proj.type.toUpperCase()} · {proj.status === 'published' ? 'Published' : 'Draft'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                    <ExportButtonGroup
                      compact
                      projectId={proj.id}
                      projectTitle={proj.title}
                      projectType={proj.type}
                      summary={proj.summary}
                      previewHtml={proj.previewHtml}
                      files={[]}
                      loadFiles={async () => {
                        const fetched = await listProjectFiles(proj.id);
                        return fetched.map((f) => ({
                          path: f.path,
                          language: f.language,
                          content: f.content,
                        }));
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => onInspectProjectInGuardian(proj)}
                      title="Inspect with AI Project Guardian"
                      className="p-1.5 rounded-md border border-[#E2E8F2] text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                    </button>
                    {proj.publishedSlug && (
                      <button
                        type="button"
                        onClick={() => onOpenPublishedSite(proj.publishedSlug!)}
                        title="Open published website"
                        className="p-1.5 rounded-md border border-[#E2E8F2] text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenProjectInCoder(proj)}
                      className="px-2.5 py-1.5 rounded-md border border-[#E2E8F2] text-[11.5px] font-medium text-[#334155] hover:bg-white cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProject(proj.id)}
                      aria-label={`Delete ${proj.title}`}
                      className="p-1.5 rounded-md text-[#94A3B8] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F2] flex items-center justify-between">
            <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
              Chat History
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="text-[12.5px] font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
            >
              Open Chat
            </button>
          </div>

          {!user ? (
            <div className="p-10 text-center text-[13.5px] text-[#64748B]">
              Sign in to view your synced AI conversations.
            </div>
          ) : loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-11 rounded-lg bg-[#F6F8FC] animate-pulse" />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-[14px] text-[#475569]">No conversations saved yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB] cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Start chatting</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF2F8]">
              {conversations.slice(0, 8).map((conv) => (
                <li key={conv.id}>
                  <button
                    type="button"
                    onClick={() => onOpenConversation(conv.id)}
                    className="w-full px-5 py-3.5 text-left hover:bg-[#F6F8FC] transition-colors cursor-pointer"
                  >
                    <div className="text-[14px] font-medium text-[#0B1220] truncate">
                      {conv.title}
                    </div>
                    <div className="text-[12px] text-[#64748B] mt-0.5 tabular-nums">
                      {conv.agentId} · {conv.messageCount} messages
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
