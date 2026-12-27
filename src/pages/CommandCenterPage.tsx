import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Archive,
  ArchiveRestore,
  ArrowRight,
  Bot,
  Check,
  Clock,
  Code2,
  Command,
  Copy,
  Database,
  ExternalLink,
  FileCode2,
  Folder,
  FolderInput,
  FolderPlus,
  Gamepad2,
  Globe,
  Heart,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MessageSquare,
  Palette,
  Pencil,
  Pin,
  Presentation,
  RefreshCw,
  ScanSearch,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  Users,
  Wand2,
  Workflow,
  X,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { useAuth } from '../context/AuthContext';
import {
  FOLDER_COLORS,
  QUICK_ACTIONS,
  formatRelativeDate,
  getSearchSuggestions,
  runGlobalSearch,
  type CommandQuickAction,
  type DateFilterPreset,
} from '../lib/commandRegistry';
import {
  clearUserActivity,
  createUserFolder,
  deleteProjectRecord,
  deleteUserFolder,
  duplicateProject,
  listProjectFiles,
  listUserActivity,
  listUserConversations,
  listUserFolders,
  listUserProjects,
  logUserActivity,
  markProjectOpened,
  renameUserFolder,
  updateProjectOrganization,
} from '../lib/firestoreService';
import { NEXORA_MODULES } from '../lib/platformModules';
import type {
  ActivityEvent,
  ActivityStatus,
  AppRoute,
  ConversationThread,
  GlobalSearchResult,
  NexoraProject,
  ProjectFile,
  ProjectFolder,
  ProjectType,
} from '../types/platform';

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

function getQuickIcon(id: string) {
  if (id === 'new-website') return Globe;
  if (id === 'new-app') return Smartphone;
  if (id === 'new-game') return Gamepad2;
  if (id === 'new-presentation') return Presentation;
  if (id === 'open-canvas') return Workflow;
  return Bot;
}

type SmartViewId = 'all' | 'recent' | 'pinned' | 'favorites' | 'unfiled' | 'archived';

interface CommandCenterPageProps {
  onNavigate: (route: AppRoute) => void;
  onQuickCreate: (route: AppRoute, studioType?: ProjectType) => void;
  onOpenProjectInCoder: (project: NexoraProject) => void;
  onInspectProjectInGuardian: (project: NexoraProject) => void;
  onOpenConversation: (conversationId: string) => void;
  onOpenPublishedSite: (slug: string) => void;
  onOpenCommandPalette: () => void;
}

export function CommandCenterPage({
  onNavigate,
  onQuickCreate,
  onOpenProjectInCoder,
  onInspectProjectInGuardian,
  onOpenConversation,
  onOpenPublishedSite,
  onOpenCommandPalette,
}: CommandCenterPageProps) {
  const { user, profile, isVerified } = useAuth();

  // Real Firestore data
  const [projects, setProjects] = useState<NexoraProject[]>([]);
  const [folders, setFolders] = useState<ProjectFolder[]>([]);
  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [filesByProject, setFilesByProject] = useState<Record<string, ProjectFile[]>>({});
  const [filesIndexed, setFilesIndexed] = useState(false);
  const [indexingFiles, setIndexingFiles] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchType, setSearchType] = useState<'all' | ProjectType | 'conversation' | 'file'>('all');
  const [searchDate, setSearchDate] = useState<DateFilterPreset>('all');

  // Organization & view state
  const [activeView, setActiveView] = useState<SmartViewId>('all');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [sortBy, setSortBy] = useState<'updated' | 'opened' | 'title'>('updated');
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityStatus>('all');

  // Folder editor state
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0].hex);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  // Project inline editing modals/state
  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
  const [renamingTitle, setRenamingTitle] = useState('');
  const [tagEditorProject, setTagEditorProject] = useState<NexoraProject | null>(null);
  const [newTagInput, setNewTagInput] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearActivity, setConfirmClearActivity] = useState(false);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!user || !isVerified) {
      setProjects([]);
      setFolders([]);
      setConversations([]);
      setActivity([]);
      setFilesByProject({});
      setFilesIndexed(false);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const [projList, folderList, convList, actList] = await Promise.all([
        listUserProjects(user.uid),
        listUserFolders(user.uid),
        listUserConversations(user.uid),
        listUserActivity(user.uid),
      ]);
      setProjects(projList);
      setFolders(folderList);
      setConversations(convList);
      setActivity(actList);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load your Command Center workspace.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, isVerified]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const recordEvent = useCallback(
    async (input: {
      kind: ActivityEvent['kind'];
      status: ActivityEvent['status'];
      title: string;
      detail: string;
      targetRoute: AppRoute;
      targetId?: string;
    }) => {
      if (!user || !isVerified) return;
      const evt = await logUserActivity(user.uid, input);
      if (evt) {
        setActivity((prev) => [evt, ...prev].slice(0, 60));
      }
    },
    [user, isVerified]
  );

  const handleIndexFiles = async () => {
    if (!user || !isVerified || projects.length === 0 || indexingFiles) return;
    setIndexingFiles(true);
    setErrorMsg('');
    try {
      const subset = projects.filter((p) => !p.archived).slice(0, 20);
      const entries = await Promise.all(
        subset.map(async (p) => {
          try {
            const files = await listProjectFiles(p.id);
            return [p.id, files] as const;
          } catch {
            return [p.id, [] as ProjectFile[]] as const;
          }
        })
      );
      const next: Record<string, ProjectFile[]> = {};
      let fileTotal = 0;
      for (const [id, files] of entries) {
        next[id] = files;
        fileTotal += files.length;
      }
      setFilesByProject(next);
      setFilesIndexed(true);
      setNoticeMsg(`Indexed ${fileTotal} files across ${subset.length} active projects.`);
      void recordEvent({
        kind: 'search',
        status: 'completed',
        title: 'Indexed project files for search',
        detail: `${fileTotal} files scanned across ${subset.length} active projects`,
        targetRoute: 'command-center',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not index project files.');
      void recordEvent({
        kind: 'error',
        status: 'error',
        title: 'File indexing failed',
        detail: err instanceof Error ? err.message : 'Unknown error',
        targetRoute: 'command-center',
      });
    } finally {
      setIndexingFiles(false);
    }
  };

  // Actions
  const handleQuickAction = (action: CommandQuickAction) => {
    void recordEvent({
      kind: 'project',
      status: 'completed',
      title: `Started ${action.label}`,
      detail: action.description,
      targetRoute: action.route,
    });
    if (action.studioType) {
      onQuickCreate(action.route, action.studioType);
    } else {
      onNavigate(action.route);
    }
  };

  const handleOpenProject = (proj: NexoraProject) => {
    const nowIso = new Date().toISOString();
    setProjects((prev) =>
      prev.map((p) => (p.id === proj.id ? { ...p, lastOpenedAt: nowIso } : p))
    );
    if (user && isVerified) {
      void markProjectOpened(proj.id);
      void recordEvent({
        kind: 'project',
        status: 'completed',
        title: `Opened "${proj.title}"`,
        detail: `Opened ${proj.type} project in Coding Workspace`,
        targetRoute: 'coder',
        targetId: proj.id,
      });
    }
    onOpenProjectInCoder(proj);
  };

  const handleToggleProjectFlag = async (
    proj: NexoraProject,
    field: 'pinned' | 'favorite' | 'archived'
  ) => {
    const nextVal = !proj[field];
    setBusyProjectId(proj.id);
    setErrorMsg('');
    try {
      await updateProjectOrganization(proj.id, { [field]: nextVal });
      setProjects((prev) =>
        prev.map((p) =>
          p.id === proj.id ? { ...p, [field]: nextVal, updatedAt: new Date().toISOString() } : p
        )
      );
      const label =
        field === 'pinned'
          ? nextVal
            ? 'Pinned'
            : 'Unpinned'
          : field === 'favorite'
            ? nextVal
              ? 'Favorited'
              : 'Removed favorite'
            : nextVal
              ? 'Archived'
              : 'Restored';
      setNoticeMsg(`${label} "${proj.title}".`);
      void recordEvent({
        kind: 'project',
        status: 'updated',
        title: `${label} "${proj.title}"`,
        detail: `Updated project organization flag (${field})`,
        targetRoute: 'command-center',
        targetId: proj.id,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update project.');
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleMoveToFolder = async (proj: NexoraProject, folderId: string) => {
    setBusyProjectId(proj.id);
    setErrorMsg('');
    try {
      await updateProjectOrganization(proj.id, { folderId });
      setProjects((prev) =>
        prev.map((p) =>
          p.id === proj.id ? { ...p, folderId, updatedAt: new Date().toISOString() } : p
        )
      );
      const targetFolder = folders.find((f) => f.id === folderId);
      const destLabel = targetFolder ? targetFolder.name : 'Unfiled';
      setNoticeMsg(`Moved "${proj.title}" to ${destLabel}.`);
      void recordEvent({
        kind: 'folder',
        status: 'updated',
        title: `Moved "${proj.title}"`,
        detail: `Placed in folder: ${destLabel}`,
        targetRoute: 'command-center',
        targetId: proj.id,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to move project.');
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleRenameProject = async (e: FormEvent, proj: NexoraProject) => {
    e.preventDefault();
    const clean = renamingTitle.trim();
    if (!clean) return;
    setBusyProjectId(proj.id);
    setErrorMsg('');
    try {
      await updateProjectOrganization(proj.id, { title: clean });
      setProjects((prev) =>
        prev.map((p) =>
          p.id === proj.id ? { ...p, title: clean, updatedAt: new Date().toISOString() } : p
        )
      );
      setRenamingProjectId(null);
      setNoticeMsg(`Renamed project to "${clean}".`);
      void recordEvent({
        kind: 'project',
        status: 'updated',
        title: `Renamed "${proj.title}" → "${clean}"`,
        detail: 'Project title updated',
        targetRoute: 'command-center',
        targetId: proj.id,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to rename project.');
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleDuplicateProject = async (proj: NexoraProject) => {
    setBusyProjectId(proj.id);
    setErrorMsg('');
    try {
      const copy = await duplicateProject(proj);
      setProjects((prev) => [copy, ...prev]);
      setNoticeMsg(`Duplicated "${proj.title}" as "${copy.title}".`);
      void recordEvent({
        kind: 'project',
        status: 'completed',
        title: `Duplicated "${proj.title}"`,
        detail: `Created copy "${copy.title}" with workspace files`,
        targetRoute: 'coder',
        targetId: copy.id,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to duplicate project.');
      void recordEvent({
        kind: 'error',
        status: 'error',
        title: `Failed duplicating "${proj.title}"`,
        detail: err instanceof Error ? err.message : 'Unknown error',
        targetRoute: 'command-center',
        targetId: proj.id,
      });
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleDeleteProject = async (proj: NexoraProject) => {
    setBusyProjectId(proj.id);
    setErrorMsg('');
    try {
      await deleteProjectRecord(proj.id);
      setProjects((prev) => prev.filter((p) => p.id !== proj.id));
      setConfirmDeleteId(null);
      setNoticeMsg(`Deleted "${proj.title}".`);
      void recordEvent({
        kind: 'project',
        status: 'updated',
        title: `Deleted "${proj.title}"`,
        detail: 'Project removed from your workspace',
        targetRoute: 'command-center',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete project.');
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleSaveTags = async (proj: NexoraProject, nextTags: string[]) => {
    setBusyProjectId(proj.id);
    setErrorMsg('');
    try {
      await updateProjectOrganization(proj.id, { tags: nextTags });
      setProjects((prev) =>
        prev.map((p) =>
          p.id === proj.id ? { ...p, tags: nextTags, updatedAt: new Date().toISOString() } : p
        )
      );
      setTagEditorProject((curr) => (curr && curr.id === proj.id ? { ...curr, tags: nextTags } : curr));
      void recordEvent({
        kind: 'project',
        status: 'updated',
        title: `Updated tags on "${proj.title}"`,
        detail: nextTags.length > 0 ? nextTags.join(', ') : 'Cleared all tags',
        targetRoute: 'command-center',
        targetId: proj.id,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update tags.');
    } finally {
      setBusyProjectId(null);
    }
  };

  // Folder CRUD
  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified || !newFolderName.trim()) return;
    setErrorMsg('');
    try {
      const created = await createUserFolder(user.uid, newFolderName, newFolderColor);
      setFolders((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setNewFolderName('');
      setShowNewFolder(false);
      setActiveFolderId(created.id);
      setNoticeMsg(`Created folder "${created.name}".`);
      void recordEvent({
        kind: 'folder',
        status: 'completed',
        title: `Created folder "${created.name}"`,
        detail: 'Ready to organize projects',
        targetRoute: 'command-center',
        targetId: created.id,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create folder.');
    }
  };

  const handleRenameFolder = async (e: FormEvent, folder: ProjectFolder) => {
    e.preventDefault();
    if (!user || !isVerified || !editingFolderName.trim()) return;
    try {
      await renameUserFolder(user.uid, folder.id, editingFolderName);
      setFolders((prev) =>
        prev
          .map((f) => (f.id === folder.id ? { ...f, name: editingFolderName.trim() } : f))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setEditingFolderId(null);
      setNoticeMsg(`Renamed folder to "${editingFolderName.trim()}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to rename folder.');
    }
  };

  const handleDeleteFolder = async (folder: ProjectFolder) => {
    if (!user || !isVerified) return;
    try {
      await deleteUserFolder(user.uid, folder.id);
      setFolders((prev) => prev.filter((f) => f.id !== folder.id));
      setProjects((prev) =>
        prev.map((p) => (p.folderId === folder.id ? { ...p, folderId: '' } : p))
      );
      if (activeFolderId === folder.id) setActiveFolderId(null);
      setNoticeMsg(`Removed folder "${folder.name}". Projects inside were moved to Unfiled.`);
      void recordEvent({
        kind: 'folder',
        status: 'updated',
        title: `Deleted folder "${folder.name}"`,
        detail: 'Projects inside remain safe in Unfiled',
        targetRoute: 'command-center',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete folder.');
    }
  };

  const handleClearActivity = async () => {
    if (!user || !isVerified) return;
    try {
      await clearUserActivity(user.uid);
      setActivity([]);
      setConfirmClearActivity(false);
      setNoticeMsg('Activity history cleared.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to clear activity.');
    }
  };

  const handleOpenSearchResult = (res: GlobalSearchResult) => {
    setSearchFocused(false);
    if (res.kind === 'project' || res.kind === 'file') {
      if (res.project) handleOpenProject(res.project);
    } else if (res.kind === 'conversation' && res.conversationId) {
      void recordEvent({
        kind: 'chat',
        status: 'completed',
        title: `Opened chat "${res.title}"`,
        detail: 'Opened from Global Search',
        targetRoute: 'chat',
        targetId: res.conversationId,
      });
      onOpenConversation(res.conversationId);
    } else if (res.kind === 'tool' && res.route) {
      onNavigate(res.route);
    }
  };

  const handleRevisitActivity = (evt: ActivityEvent) => {
    if (evt.targetRoute === 'coder' && evt.targetId) {
      const targetProj = projects.find((p) => p.id === evt.targetId);
      if (targetProj) {
        onOpenProjectInCoder(targetProj);
        return;
      }
    }
    if (evt.targetRoute === 'chat' && evt.targetId) {
      onOpenConversation(evt.targetId);
      return;
    }
    onNavigate(evt.targetRoute);
  };

  // Search results & suggestions
  const isSearchActive =
    searchQuery.trim().length > 0 || searchType !== 'all' || searchDate !== 'all';

  const searchResults = useMemo(
    () =>
      runGlobalSearch({
        query: searchQuery,
        projects,
        filesByProject,
        conversations,
        typeFilter: searchType,
        dateFilter: searchDate,
        includeArchived: activeView === 'archived',
      }),
    [searchQuery, projects, filesByProject, conversations, searchType, searchDate, activeView]
  );

  const suggestions = useMemo(
    () => getSearchSuggestions({ query: searchQuery, projects, conversations }),
    [searchQuery, projects, conversations]
  );

  // Filtered projects for Unified Dashboard
  const filteredProjects = useMemo(() => {
    let list = projects.slice();
    if (activeFolderId) {
      list = list.filter((p) => p.folderId === activeFolderId && !p.archived);
    } else if (activeView === 'archived') {
      list = list.filter((p) => p.archived);
    } else if (activeView === 'pinned') {
      list = list.filter((p) => p.pinned && !p.archived);
    } else if (activeView === 'favorites') {
      list = list.filter((p) => p.favorite && !p.archived);
    } else if (activeView === 'unfiled') {
      list = list.filter((p) => !p.folderId && !p.archived);
    } else if (activeView === 'recent') {
      list = list
        .filter((p) => !p.archived)
        .sort((a, b) => {
          const ta = Date.parse(a.lastOpenedAt ?? a.updatedAt ?? '0');
          const tb = Date.parse(b.lastOpenedAt ?? b.updatedAt ?? '0');
          return tb - ta;
        });
      return list;
    } else {
      list = list.filter((p) => !p.archived);
    }

    return list.sort((a, b) => {
      if (a.pinned !== b.pinned && activeView !== 'archived') {
        return a.pinned ? -1 : 1;
      }
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'opened') {
        return (
          Date.parse(b.lastOpenedAt ?? b.updatedAt ?? '0') -
          Date.parse(a.lastOpenedAt ?? a.updatedAt ?? '0')
        );
      }
      return Date.parse(b.updatedAt ?? '0') - Date.parse(a.updatedAt ?? '0');
    });
  }, [projects, activeFolderId, activeView, sortBy]);

  const activeProjects = useMemo(() => projects.filter((p) => !p.archived), [projects]);
  const pinnedOrFavProjects = useMemo(
    () => activeProjects.filter((p) => p.pinned || p.favorite).slice(0, 4),
    [activeProjects]
  );
  const recentlyOpened = useMemo(
    () =>
      activeProjects
        .filter((p) => Boolean(p.lastOpenedAt))
        .sort((a, b) => Date.parse(b.lastOpenedAt!) - Date.parse(a.lastOpenedAt!))
        .slice(0, 4),
    [activeProjects]
  );

  const filteredActivity = useMemo(() => {
    if (activityFilter === 'all') return activity;
    return activity.filter((a) => a.status === activityFilter);
  }, [activity, activityFilter]);

  const folderNameById = useMemo(() => {
    const m = new Map<string, ProjectFolder>();
    folders.forEach((f) => m.set(f.id, f));
    return m;
  }, [folders]);

  const smartCounts = useMemo(
    () => ({
      all: activeProjects.length,
      recent: activeProjects.length,
      pinned: activeProjects.filter((p) => p.pinned).length,
      favorites: activeProjects.filter((p) => p.favorite).length,
      unfiled: activeProjects.filter((p) => !p.folderId).length,
      archived: projects.filter((p) => p.archived).length,
    }),
    [activeProjects, projects]
  );

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-nexora-in">
      {/* Hero Command Band (Dark Navy + Electric Blue Architectural Grid) */}
      <section className="rounded-xl bg-[#0B1220] text-white p-5 sm:p-7 nexora-grid-bg border border-[#1E293B] space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-white">
              NEXORA Command Center
            </h2>
            <p className="text-[13.5px] text-slate-300 max-w-[62ch]">
              {user
                ? `${profile?.displayName ? `${profile.displayName.split(' ')[0]}'s private hub` : 'Your private hub'} for projects, custom folders, global search, quick creation, and live activity.`
                : 'Search AI tools and launch quick actions. Sign in with a verified account to organize your private projects and chat history.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-[#273549] border border-[#334155] text-[13px] font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <Command className="w-4 h-4 text-[#60A5FA]" />
              <span>Command Palette</span>
              <span className="font-mono text-[11px] text-slate-300 ml-1">Ctrl+K</span>
            </button>
            {user && isVerified && (
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                disabled={loading}
                aria-label="Refresh workspace"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#1E293B] hover:bg-[#273549] border border-[#334155] text-slate-200 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Global Search Bar + Suggestions + Filters */}
        <div className="relative space-y-3">
          <div className="flex flex-col md:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#60A5FA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects, files, documents, tags, or chat history..."
                aria-label="Global workspace search"
                className="w-full h-11 pl-10 pr-10 rounded-lg bg-[#111B2E] border border-[#334155] focus:border-[#3B82F6] focus:outline-none text-[14px] text-white placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear global search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {/* Instant Search Suggestions Dropdown */}
              {searchFocused && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 bg-[#111B2E] border border-[#334155] rounded-lg shadow-xl py-1.5">
                  <div className="px-3 py-1 text-[11px] font-medium text-slate-400">
                    Suggestions
                  </div>
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSearchQuery(s);
                        setSearchFocused(false);
                      }}
                      className="w-full px-3 py-2 text-left text-[13px] text-slate-100 hover:bg-[#1E293B] flex items-center gap-2 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
                      <span className="truncate">{s}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={searchType}
                onChange={(e) =>
                  setSearchType(
                    e.target.value as 'all' | ProjectType | 'conversation' | 'file'
                  )
                }
                aria-label="Filter by type"
                className="h-11 px-3 rounded-lg bg-[#111B2E] border border-[#334155] text-[13px] text-slate-100 cursor-pointer"
              >
                <option value="all">All Types</option>
                <option value="web">Websites</option>
                <option value="app">Apps</option>
                <option value="code">Code</option>
                <option value="design">Design</option>
                <option value="document">Documents</option>
                <option value="presentation">Presentations</option>
                <option value="file">Project Files</option>
                <option value="conversation">Chat History</option>
              </select>

              <select
                value={searchDate}
                onChange={(e) => setSearchDate(e.target.value as DateFilterPreset)}
                aria-label="Filter by date"
                className="h-11 px-3 rounded-lg bg-[#111B2E] border border-[#334155] text-[13px] text-slate-100 cursor-pointer"
              >
                <option value="all">Any Date</option>
                <option value="today">Last 24 Hours</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
              </select>

              {user && isVerified && projects.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleIndexFiles()}
                  disabled={indexingFiles}
                  className="h-11 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {indexingFiles ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileCode2 className="w-3.5 h-3.5" />
                  )}
                  <span>{filesIndexed ? 'Re-index Files' : 'Index Files'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Real KPI Summary Strip inside Hero */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
            {[
              { label: 'Active Projects', value: activeProjects.length },
              {
                label: 'Pinned & Favorites',
                value: activeProjects.filter((p) => p.pinned || p.favorite).length,
              },
              {
                label: 'Published Sites',
                value: activeProjects.filter((p) => p.status === 'published').length,
              },
              { label: 'Custom Folders', value: folders.length },
              { label: 'Conversations', value: conversations.length },
            ].map((m) => (
              <div
                key={m.label}
                className="px-3.5 py-2.5 rounded-lg bg-[#111B2E]/90 border border-[#1E293B]"
              >
                <div className="font-display text-[20px] font-bold text-white tabular-nums leading-tight">
                  {user && isVerified ? m.value : '—'}
                </div>
                <div className="text-[11.5px] text-slate-400 mt-0.5">{m.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feedback Banner */}
      {(errorMsg || noticeMsg) && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-[13px] ${
            errorMsg
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
          }`}
        >
          <span>{errorMsg || noticeMsg}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setNoticeMsg('');
            }}
            aria-label="Dismiss notice"
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Global Search Results Panel (shown when query or filters active) */}
      {isSearchActive && (
        <section className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8F2] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#0B1220]">
              <Search className="w-4 h-4 text-[#2563EB]" />
              <span>Search Results</span>
              <span className="text-[12px] font-normal text-[#64748B] tabular-nums">
                · {searchResults.length} found
                {!filesIndexed && ' · click Index Files to include source code'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchType('all');
                setSearchDate('all');
              }}
              className="text-[12.5px] font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          </div>
          {searchResults.length === 0 ? (
            <div className="p-8 text-center text-[13.5px] text-[#64748B]">
              No matching projects, files, documents, or chats found for your filters.
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF2F8]">
              {searchResults.slice(0, 25).map((res) => (
                <li key={res.id}>
                  <button
                    type="button"
                    onClick={() => handleOpenSearchResult(res)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F6F8FC] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {res.kind === 'file' ? (
                        <FileCode2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                      ) : res.kind === 'conversation' ? (
                        <MessageSquare className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                      ) : res.kind === 'tool' ? (
                        <Sparkles className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                      ) : (
                        <Folder className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                      )}
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#0B1220] truncate">
                          {res.title}
                        </div>
                        <div className="text-[12px] text-[#64748B] truncate">
                          {res.subtitle}
                          {res.date ? ` · ${formatRelativeDate(res.date)}` : ''}
                        </div>
                        {res.matchedSnippet && (
                          <div className="text-[12px] font-mono text-[#475569] mt-1 truncate">
                            {res.matchedSnippet}
                          </div>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#64748B] shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Quick Actions Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">Quick Actions</h3>
          <span className="text-[12px] text-[#64748B]">Launch real builders instantly</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {QUICK_ACTIONS.map((action) => {
            const Icon = getQuickIcon(action.id);
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => handleQuickAction(action)}
                className="nexora-card rounded-xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-display text-[13.5px] font-semibold text-[#0B1220] leading-snug">
                    {action.label}
                  </div>
                  <div className="text-[11.5px] text-[#64748B] mt-0.5 line-clamp-2">
                    {action.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split: Folders + Projects | Activity Center */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left + Center: Organization Rail & Unified Projects */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* Pinned / Recently Opened highlights when signed in */}
          {user && isVerified && (pinnedOrFavProjects.length > 0 || recentlyOpened.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pinnedOrFavProjects.length > 0 && (
                <div className="bg-white border border-[#E2E8F2] rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0B1220]">
                    <Pin className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Pinned & Favorites</span>
                  </div>
                  <div className="space-y-1.5">
                    {pinnedOrFavProjects.map((proj) => (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => handleOpenProject(proj)}
                        className="w-full px-3 py-2 rounded-lg bg-[#F6F8FC] hover:bg-[#EFF6FF] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[#0B1220] truncate">
                            {proj.title}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {proj.type.toUpperCase()} · {proj.status === 'published' ? 'Published' : 'Draft'}
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {recentlyOpened.length > 0 && (
                <div className="bg-white border border-[#E2E8F2] rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0B1220]">
                    <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Recently Opened</span>
                  </div>
                  <div className="space-y-1.5">
                    {recentlyOpened.map((proj) => (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => handleOpenProject(proj)}
                        className="w-full px-3 py-2 rounded-lg bg-[#F6F8FC] hover:bg-[#EFF6FF] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[#0B1220] truncate">
                            {proj.title}
                          </div>
                          <div className="text-[11px] text-[#64748B] tabular-nums">
                            Opened {formatRelativeDate(proj.lastOpenedAt)}
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Unified Projects + Folders Panel */}
          <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
            {/* Toolbar */}
            <div className="px-5 py-4 border-b border-[#E2E8F2] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
                  {activeFolderId
                    ? folderNameById.get(activeFolderId)?.name ?? 'Folder'
                    : activeView === 'all'
                      ? 'All Projects'
                      : activeView === 'recent'
                        ? 'Recently Opened'
                        : activeView === 'pinned'
                          ? 'Pinned Projects'
                          : activeView === 'favorites'
                            ? 'Favorite Projects'
                            : activeView === 'unfiled'
                              ? 'Unfiled Projects'
                              : 'Archived Projects'}
                </h3>
                <div className="text-[12px] text-[#64748B] tabular-nums">
                  {user && isVerified
                    ? `${filteredProjects.length} ${filteredProjects.length === 1 ? 'project' : 'projects'}`
                    : 'Private workspace'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'updated' | 'opened' | 'title')}
                  aria-label="Sort projects"
                  className="h-9 px-2.5 rounded-lg border border-[#E2E8F2] bg-white text-[12.5px] text-[#334155] cursor-pointer"
                >
                  <option value="updated">Sort: Last Modified</option>
                  <option value="opened">Sort: Recently Opened</option>
                  <option value="title">Sort: Name (A–Z)</option>
                </select>

                <div className="flex items-center border border-[#E2E8F2] rounded-lg p-0.5 bg-[#F6F8FC]">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    className={`p-1.5 rounded-md cursor-pointer ${
                      viewMode === 'grid' ? 'bg-white text-[#2563EB] shadow-sm' : 'text-[#64748B]'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    aria-label="List view"
                    className={`p-1.5 rounded-md cursor-pointer ${
                      viewMode === 'table' ? 'bg-white text-[#2563EB] shadow-sm' : 'text-[#64748B]'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onQuickCreate('studio', 'web')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12.5px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  <span>New Project</span>
                </button>
              </div>
            </div>

            {/* Smart View Tabs & Custom Folders Bar */}
            <div className="px-5 py-3 bg-[#F6F8FC] border-b border-[#E2E8F2] space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: 'all', label: 'All', count: smartCounts.all },
                    { id: 'recent', label: 'Recent', count: smartCounts.recent },
                    { id: 'pinned', label: 'Pinned', count: smartCounts.pinned },
                    { id: 'favorites', label: 'Favorites', count: smartCounts.favorites },
                    { id: 'unfiled', label: 'Unfiled', count: smartCounts.unfiled },
                    { id: 'archived', label: 'Archived', count: smartCounts.archived },
                  ] as const
                ).map((tab) => {
                  const active = !activeFolderId && activeView === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveFolderId(null);
                        setActiveView(tab.id);
                      }}
                      className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                        active
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-white border border-[#E2E8F2] text-[#334155] hover:bg-[#EFF6FF]'
                      }`}
                    >
                      {tab.label}
                      {user && isVerified ? ` (${tab.count})` : ''}
                    </button>
                  );
                })}
              </div>

              {/* Custom Folders Row */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11.5px] font-semibold text-[#64748B] flex items-center gap-1">
                  <Folder className="w-3.5 h-3.5" />
                  <span>Folders:</span>
                </span>

                {folders.map((folder) => {
                  const isActive = activeFolderId === folder.id;
                  const count = activeProjects.filter((p) => p.folderId === folder.id).length;

                  if (editingFolderId === folder.id) {
                    return (
                      <form
                        key={folder.id}
                        onSubmit={(e) => void handleRenameFolder(e, folder)}
                        className="inline-flex items-center gap-1"
                      >
                        <input
                          autoFocus
                          value={editingFolderName}
                          onChange={(e) => setEditingFolderName(e.target.value)}
                          maxLength={60}
                          className="h-7 w-32 px-2 rounded border border-[#2563EB] bg-white text-[12px]"
                        />
                        <button
                          type="submit"
                          aria-label="Save folder name"
                          className="p-1 text-[#2563EB] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingFolderId(null)}
                          aria-label="Cancel rename"
                          className="p-1 text-[#64748B] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={folder.id}
                      className={`inline-flex items-center rounded-md border text-[12px] transition-colors ${
                        isActive
                          ? 'bg-[#0B1220] border-[#0B1220] text-white'
                          : 'bg-white border-[#E2E8F2] text-[#334155]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveFolderId(isActive ? null : folder.id)}
                        className="px-2.5 py-1 flex items-center gap-1.5 cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: folder.color }}
                        />
                        <span>{folder.name}</span>
                        <span className="opacity-70 tabular-nums">{count}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFolderId(folder.id);
                          setEditingFolderName(folder.name);
                        }}
                        aria-label={`Rename ${folder.name}`}
                        className="px-1 py-1 opacity-70 hover:opacity-100 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteFolder(folder)}
                        aria-label={`Delete ${folder.name}`}
                        className="pr-2 pl-0.5 py-1 opacity-70 hover:opacity-100 hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}

                {user && isVerified && !showNewFolder && (
                  <button
                    type="button"
                    onClick={() => setShowNewFolder(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-dashed border-[#CBD5E1] bg-white text-[12px] font-medium text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>New Folder</span>
                  </button>
                )}

                {showNewFolder && (
                  <form
                    onSubmit={(e) => void handleCreateFolder(e)}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <input
                      autoFocus
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="Folder name"
                      maxLength={60}
                      className="h-7 w-36 px-2.5 rounded border border-[#2563EB] bg-white text-[12px]"
                    />
                    <div className="flex items-center gap-1">
                      {FOLDER_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setNewFolderColor(c.hex)}
                          aria-label={c.name}
                          className={`w-4 h-4 rounded-sm cursor-pointer border ${
                            newFolderColor === c.hex ? 'border-[#0B1220] scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded bg-[#2563EB] text-white text-[11.5px] font-semibold cursor-pointer"
                    >
                      Create
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewFolder(false)}
                      className="p-1 text-[#64748B] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Project Content States */}
            {!user ? (
              <div className="p-10 text-center space-y-3">
                <div className="font-display text-[17px] font-semibold text-[#0B1220]">
                  Sign in to access your private projects
                </div>
                <p className="text-[13.5px] text-[#64748B] max-w-[44ch] mx-auto">
                  NEXORA never displays fake project data. Sign in to view, search, pin, tag, and
                  organize your real projects in custom folders.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('auth')}
                  className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            ) : !isVerified ? (
              <div className="p-10 text-center text-[13.5px] text-[#475569]">
                Verify your email address to unlock cloud projects, folders, and activity sync.
              </div>
            ) : loading ? (
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-32 rounded-xl bg-[#F6F8FC]" />
                ))}
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="p-10 text-center space-y-2.5">
                <div className="text-[15px] font-semibold text-[#0B1220]">
                  No projects in this view
                </div>
                <p className="text-[13px] text-[#64748B]">
                  {activeFolderId
                    ? 'Move an existing project into this folder or create a new one.'
                    : activeView === 'archived'
                      ? 'Archived projects will appear here.'
                      : 'Create a website, presentation, app, or code project to get started.'}
                </p>
                {activeView === 'all' && !activeFolderId && (
                  <button
                    type="button"
                    onClick={() => onQuickCreate('studio', 'web')}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-[13px] font-semibold cursor-pointer"
                  >
                    <span>Open Creation Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredProjects.map((proj) => {
                  const busy = busyProjectId === proj.id;
                  const folder = proj.folderId ? folderNameById.get(proj.folderId) : undefined;
                  return (
                    <article
                      key={proj.id}
                      className="rounded-xl border border-[#E2E8F2] p-4 flex flex-col justify-between gap-3.5 hover:border-[#BFDBFE] transition-colors bg-white"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          {renamingProjectId === proj.id ? (
                            <form
                              onSubmit={(e) => void handleRenameProject(e, proj)}
                              className="flex-1 flex items-center gap-1.5"
                            >
                              <input
                                autoFocus
                                value={renamingTitle}
                                onChange={(e) => setRenamingTitle(e.target.value)}
                                maxLength={140}
                                className="flex-1 h-8 px-2.5 rounded border border-[#2563EB] text-[13.5px]"
                              />
                              <button
                                type="submit"
                                aria-label="Save name"
                                className="p-1 text-[#2563EB] cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingProjectId(null)}
                                aria-label="Cancel rename"
                                className="p-1 text-[#64748B] cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenProject(proj)}
                              className="font-display text-[15.5px] font-semibold text-[#0B1220] hover:text-[#2563EB] text-left truncate flex-1 cursor-pointer"
                            >
                              {proj.title}
                            </button>
                          )}

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleProjectFlag(proj, 'pinned')}
                              title={proj.pinned ? 'Unpin project' : 'Pin project'}
                              aria-label={proj.pinned ? 'Unpin project' : 'Pin project'}
                              className={`p-1.5 rounded-md cursor-pointer ${
                                proj.pinned
                                  ? 'text-[#2563EB] bg-[#EFF6FF]'
                                  : 'text-[#94A3B8] hover:text-[#0B1220]'
                              }`}
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleProjectFlag(proj, 'favorite')}
                              title={proj.favorite ? 'Remove favorite' : 'Add to favorites'}
                              aria-label={proj.favorite ? 'Remove favorite' : 'Add to favorites'}
                              className={`p-1.5 rounded-md cursor-pointer ${
                                proj.favorite
                                  ? 'text-[#DC2626] bg-red-50'
                                  : 'text-[#94A3B8] hover:text-[#0B1220]'
                              }`}
                            >
                              <Heart
                                className="w-3.5 h-3.5"
                                fill={proj.favorite ? 'currentColor' : 'none'}
                              />
                            </button>
                          </div>
                        </div>

                        <div className="text-[12px] text-[#64748B] tabular-nums flex flex-wrap items-center gap-x-1.5">
                          <span>{proj.type.toUpperCase()}</span>
                          <span>·</span>
                          <span>
                            {proj.archived
                              ? 'Archived'
                              : proj.status === 'published'
                                ? 'Published'
                                : 'Draft'}
                          </span>
                          <span>·</span>
                          <span>Updated {formatRelativeDate(proj.updatedAt)}</span>
                          {folder && (
                            <>
                              <span>·</span>
                              <span className="text-[#334155]">{folder.name}</span>
                            </>
                          )}
                        </div>

                        {proj.summary && (
                          <p className="text-[12.5px] text-[#475569] line-clamp-2">{proj.summary}</p>
                        )}

                        {proj.tags && proj.tags.length > 0 && (
                          <div className="text-[11.5px] text-[#2563EB] pt-0.5 truncate">
                            {proj.tags.map((t) => `#${t}`).join(' · ')}
                          </div>
                        )}
                      </div>

                      {/* Organization Actions */}
                      <div className="pt-3 border-t border-[#EEF2F8] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FolderInput className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                          <select
                            disabled={busy}
                            value={proj.folderId ?? ''}
                            onChange={(e) => void handleMoveToFolder(proj, e.target.value)}
                            aria-label={`Move ${proj.title} to folder`}
                            className="h-7 px-2 rounded border border-[#E2E8F2] bg-[#F6F8FC] text-[11.5px] text-[#334155] max-w-[130px] cursor-pointer"
                          >
                            <option value="">Unfiled</option>
                            {folders.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingProjectId(proj.id);
                              setRenamingTitle(proj.title);
                            }}
                            title="Rename"
                            aria-label={`Rename ${proj.title}`}
                            className="p-1.5 rounded-md text-[#64748B] hover:bg-[#F6F8FC] hover:text-[#0B1220] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTagEditorProject(proj);
                              setNewTagInput('');
                            }}
                            title="Manage tags"
                            aria-label={`Tags for ${proj.title}`}
                            className="p-1.5 rounded-md text-[#64748B] hover:bg-[#F6F8FC] hover:text-[#2563EB] cursor-pointer"
                          >
                            <Tag className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDuplicateProject(proj)}
                            title="Duplicate"
                            aria-label={`Duplicate ${proj.title}`}
                            className="p-1.5 rounded-md text-[#64748B] hover:bg-[#F6F8FC] hover:text-[#2563EB] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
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
                            onOpenDownloads={() => onNavigate('downloads')}
                          />
                          <button
                            type="button"
                            onClick={() => onInspectProjectInGuardian(proj)}
                            title="Inspect with AI Project Guardian"
                            aria-label={`Inspect ${proj.title}`}
                            className="p-1.5 rounded-md text-[#64748B] hover:bg-[#F6F8FC] hover:text-[#2563EB] cursor-pointer"
                          >
                            <Shield className="w-3.5 h-3.5" />
                          </button>
                          {proj.publishedSlug && (
                            <button
                              type="button"
                              onClick={() => onOpenPublishedSite(proj.publishedSlug!)}
                              title="Open published website"
                              className="p-1.5 rounded-md text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleProjectFlag(proj, 'archived')}
                            title={proj.archived ? 'Restore project' : 'Archive project'}
                            aria-label={proj.archived ? 'Restore project' : 'Archive project'}
                            className="p-1.5 rounded-md text-[#64748B] hover:bg-[#F6F8FC] hover:text-[#0B1220] cursor-pointer"
                          >
                            {proj.archived ? (
                              <ArchiveRestore className="w-3.5 h-3.5" />
                            ) : (
                              <Archive className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {confirmDeleteId === proj.id ? (
                            <div className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeleteProject(proj)}
                                className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[11px] text-[#64748B] cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(proj.id)}
                              title="Delete project"
                              aria-label={`Delete ${proj.title}`}
                              className="p-1.5 rounded-md text-[#94A3B8] hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-[#F6F8FC] border-b border-[#E2E8F2] text-[11.5px] text-[#64748B]">
                    <tr>
                      <th className="px-5 py-2.5 font-semibold">Project</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                      <th className="px-3 py-2.5 font-semibold">Folder</th>
                      <th className="px-3 py-2.5 font-semibold">Updated</th>
                      <th className="px-5 py-2.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F8]">
                    {filteredProjects.map((proj) => {
                      const folder = proj.folderId ? folderNameById.get(proj.folderId) : undefined;
                      return (
                        <tr key={proj.id} className="hover:bg-[#F6F8FC]/60">
                          <td className="px-5 py-3">
                            <button
                              type="button"
                              onClick={() => handleOpenProject(proj)}
                              className="font-medium text-[#0B1220] hover:text-[#2563EB] cursor-pointer text-left"
                            >
                              {proj.title}
                            </button>
                            <div className="text-[11.5px] text-[#64748B]">
                              {proj.type.toUpperCase()}
                              {proj.tags && proj.tags.length > 0
                                ? ` · ${proj.tags.slice(0, 2).join(', ')}`
                                : ''}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-[12px] text-[#475569] whitespace-nowrap">
                            {proj.archived
                              ? 'Archived'
                              : proj.status === 'published'
                                ? 'Published'
                                : 'Draft'}
                          </td>
                          <td className="px-3 py-3 text-[12px] text-[#475569] whitespace-nowrap">
                            {folder?.name ?? 'Unfiled'}
                          </td>
                          <td className="px-3 py-3 text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                            {formatRelativeDate(proj.updatedAt)}
                          </td>
                          <td className="px-5 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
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
                                onOpenDownloads={() => onNavigate('downloads')}
                              />
                              <button
                                type="button"
                                onClick={() => void handleToggleProjectFlag(proj, 'pinned')}
                                aria-label="Pin"
                                className={`p-1 rounded cursor-pointer ${
                                  proj.pinned ? 'text-[#2563EB]' : 'text-[#94A3B8]'
                                }`}
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDuplicateProject(proj)}
                                aria-label="Duplicate"
                                className="p-1 rounded text-[#64748B] hover:text-[#2563EB] cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTagEditorProject(proj);
                                  setNewTagInput('');
                                }}
                                aria-label="Tags"
                                className="p-1 rounded text-[#64748B] hover:text-[#2563EB] cursor-pointer"
                              >
                                <Tag className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleProjectFlag(proj, 'archived')}
                                aria-label="Archive"
                                className="p-1 rounded text-[#64748B] hover:text-[#0B1220] cursor-pointer"
                              >
                                {proj.archived ? (
                                  <ArchiveRestore className="w-3.5 h-3.5" />
                                ) : (
                                  <Archive className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* All AI Tools Directory */}
          <section className="space-y-3">
            <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
              All NEXORA AI Tools
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {NEXORA_MODULES.map((mod) => {
                const Icon = MODULE_ICONS[mod.key] ?? Sparkles;
                return (
                  <button
                    key={mod.key}
                    type="button"
                    onClick={() => onNavigate(mod.route)}
                    className="nexora-card rounded-xl p-3.5 text-left flex items-start gap-2.5 cursor-pointer"
                  >
                    <Icon className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#0B1220] truncate">
                        {mod.title}
                      </div>
                      <div className="text-[11.5px] text-[#64748B] truncate">{mod.shortDesc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Activity Center */}
        <aside className="xl:col-span-4 bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F2] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#2563EB]" />
              <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
                Activity Center
              </h3>
            </div>
            {activity.length > 0 && !confirmClearActivity && (
              <button
                type="button"
                onClick={() => setConfirmClearActivity(true)}
                className="text-[12px] text-[#64748B] hover:text-red-600 cursor-pointer"
              >
                Clear
              </button>
            )}
            {confirmClearActivity && (
              <div className="flex items-center gap-1.5 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => void handleClearActivity()}
                  className="font-semibold text-red-600 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearActivity(false)}
                  className="text-[#64748B] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Activity Status Filter */}
          <div className="px-4 py-2.5 bg-[#F6F8FC] border-b border-[#E2E8F2] flex items-center gap-1 overflow-x-auto">
            {(['all', 'completed', 'ongoing', 'updated', 'error'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setActivityFilter(st)}
                className={`px-2.5 py-1 rounded text-[11.5px] font-medium capitalize whitespace-nowrap cursor-pointer ${
                  activityFilter === st
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#475569] hover:bg-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {!user ? (
            <div className="p-8 text-center text-[13px] text-[#64748B]">
              Sign in to record and revisit your private workspace activity.
            </div>
          ) : loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 rounded-lg bg-[#F6F8FC]" />
              ))}
            </div>
          ) : filteredActivity.length === 0 ? (
            <div className="p-8 text-center space-y-1">
              <div className="text-[13.5px] font-medium text-[#0B1220]">No activity yet</div>
              <div className="text-[12px] text-[#64748B]">
                Opening projects, organizing folders, indexing files, and launching tools will
                appear here automatically.
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF2F8] max-h-[600px] overflow-y-auto">
              {filteredActivity.map((evt) => (
                <li key={evt.id}>
                  <button
                    type="button"
                    onClick={() => handleRevisitActivity(evt)}
                    className="w-full px-5 py-3.5 text-left hover:bg-[#F6F8FC] transition-colors cursor-pointer space-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13px] font-medium text-[#0B1220] leading-snug">
                        {evt.title}
                      </span>
                      <span className="text-[11px] text-[#64748B] tabular-nums shrink-0">
                        {formatRelativeDate(evt.createdAt)}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#64748B] truncate">
                      <span
                        className={
                          evt.status === 'error'
                            ? 'text-red-600 font-medium'
                            : evt.status === 'ongoing'
                              ? 'text-[#2563EB] font-medium'
                              : 'text-[#475569]'
                        }
                      >
                        {evt.status === 'error'
                          ? 'Error'
                          : evt.status === 'ongoing'
                            ? 'Ongoing'
                            : evt.status === 'updated'
                              ? 'Updated'
                              : 'Completed'}
                      </span>
                      {evt.detail ? ` · ${evt.detail}` : ''}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      {/* Tag Editor Modal */}
      {tagEditorProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/50 backdrop-blur-[1px]"
          onClick={() => setTagEditorProject(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white border border-[#E2E8F2] rounded-xl p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
                  Project Tags
                </h3>
                <p className="text-[12.5px] text-[#64748B] truncate">{tagEditorProject.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setTagEditorProject(null)}
                aria-label="Close tags modal"
                className="p-1 text-[#64748B] hover:text-[#0B1220] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = newTagInput.trim().slice(0, 32);
                if (!clean) return;
                const current = tagEditorProject.tags ?? [];
                if (current.length >= 10) return;
                if (!current.some((t) => t.toLowerCase() === clean.toLowerCase())) {
                  void handleSaveTags(tagEditorProject, [...current, clean]);
                }
                setNewTagInput('');
              }}
              className="flex gap-2"
            >
              <input
                autoFocus
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                placeholder="Add a tag (e.g. client, launch)"
                maxLength={32}
                className="flex-1 h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px]"
              />
              <button
                type="submit"
                disabled={(tagEditorProject.tags?.length ?? 0) >= 10}
                className="px-4 h-9 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12.5px] font-semibold disabled:opacity-50 cursor-pointer"
              >
                Add
              </button>
            </form>

            <div className="space-y-1.5">
              {(tagEditorProject.tags ?? []).length === 0 ? (
                <div className="text-[12.5px] text-[#64748B]">
                  No tags yet. Add up to 10 tags to filter and find this project faster.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(tagEditorProject.tags ?? []).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        void handleSaveTags(
                          tagEditorProject,
                          (tagEditorProject.tags ?? []).filter((t) => t !== tag)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E2E8F2] bg-[#F6F8FC] text-[12px] text-[#0B1220] hover:border-red-300 cursor-pointer"
                    >
                      <span>#{tag}</span>
                      <X className="w-3 h-3 text-[#64748B]" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
