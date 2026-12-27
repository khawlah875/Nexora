import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Check,
  Copy,
  FolderLock,
  FolderOpen,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Shield,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  acceptTeamInvite,
  createTeamInvite,
  createTeamWorkspace,
  listTeamWorkspaces,
  postTeamComment,
  shareTeamProject,
  updateTeamMemberRole,
  updateTeamProject,
} from '../lib/platformApi';
import type {
  AppRoute,
  ProjectType,
  TeamRole,
  TeamSharedProject,
  TeamWorkspaceRecord,
} from '../types/platform';

interface TeamWorkspacePageProps {
  onNavigate: (route: AppRoute) => void;
}

function getInviteTokenFromHash(): string {
  const hash = window.location.hash;
  const qIdx = hash.indexOf('?');
  if (qIdx < 0) return '';
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  return params.get('invite') || '';
}

const ROLE_LABELS: Record<TeamRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  editor: 'Editor',
  viewer: 'Viewer',
};

const STATUS_OPTIONS: Array<{ value: TeamSharedProject['status']; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'in_review', label: 'In Review' },
  { value: 'completed', label: 'Completed' },
];

export function TeamWorkspacePage({ onNavigate }: TeamWorkspacePageProps) {
  const { user } = useAuth();

  const [workspaces, setWorkspaces] = useState<TeamWorkspaceRecord[]>([]);
  const [selectedWsId, setSelectedWsId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [activeTab, setActiveTab] = useState<'projects' | 'members' | 'activity'>('projects');

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create workspace form
  const [newWsName, setNewWsName] = useState('');
  const [newWsDesc, setNewWsDesc] = useState('');

  // Invite form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<TeamRole, 'owner'>>('editor');
  const [lastInviteResult, setLastInviteResult] = useState<{
    inviteUrl: string;
    inviteToken: string;
    expiresAt: string;
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Accept invite form
  const [manualInviteToken, setManualInviteToken] = useState(() => getInviteTokenFromHash());

  // Share project form
  const [projTitle, setProjTitle] = useState('');
  const [projType, setProjType] = useState<ProjectType>('web');
  const [projVisibility, setProjVisibility] = useState<'private' | 'workspace'>('workspace');
  const [projSummary, setProjSummary] = useState('');

  // Comment input
  const [commentBody, setCommentBody] = useState('');

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === selectedWsId) ?? workspaces[0] ?? null,
    [workspaces, selectedWsId]
  );

  const selectedProject = useMemo(
    () =>
      activeWorkspace?.projects.find((p) => p.id === selectedProjectId) ??
      activeWorkspace?.projects[0] ??
      null,
    [activeWorkspace, selectedProjectId]
  );

  const projectComments = useMemo(() => {
    if (!activeWorkspace || !selectedProject) return [];
    return activeWorkspace.comments.filter((c) => c.projectId === selectedProject.id);
  }, [activeWorkspace, selectedProject]);

  const upsertWorkspace = useCallback((ws: TeamWorkspaceRecord) => {
    setWorkspaces((prev) => {
      const exists = prev.some((item) => item.id === ws.id);
      return exists ? prev.map((item) => (item.id === ws.id ? ws : item)) : [ws, ...prev];
    });
    setSelectedWsId(ws.id);
  }, []);

  const loadWorkspaces = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const list = await listTeamWorkspaces(token);
      setWorkspaces(list);
      if (list.length > 0) {
        setSelectedWsId((prev) => (prev && list.some((w) => w.id === prev) ? prev : list[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load team workspaces.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadWorkspaces();
  }, [loadWorkspaces]);

  const handleCreateWorkspace = async () => {
    if (!user) return;
    if (!newWsName.trim()) {
      setError('Enter a workspace name first.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const token = await user.getIdToken();
      const ws = await createTeamWorkspace(
        { name: newWsName.trim(), description: newWsDesc.trim() },
        token
      );
      upsertWorkspace(ws);
      setNewWsName('');
      setNewWsDesc('');
      setNotice(`Workspace "${ws.name}" created.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workspace.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendInvite = async () => {
    if (!user || !activeWorkspace) return;
    if (!inviteEmail.trim()) {
      setError('Enter the teammate email address to generate an invite.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const token = await user.getIdToken();
      const res = await createTeamInvite(
        activeWorkspace.id,
        { email: inviteEmail.trim(), role: inviteRole },
        token
      );
      upsertWorkspace(res.workspace);
      setLastInviteResult({
        inviteUrl: res.inviteUrl,
        inviteToken: res.inviteToken,
        expiresAt: res.expiresAt,
      });
      setInviteEmail('');
      setNotice('One-time invite created. Share the link securely with the invited teammate.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create invitation.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptInvite = async () => {
    if (!user) return;
    const raw = manualInviteToken.trim();
    if (!raw) {
      setError('Paste an invitation token to accept.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const token = await user.getIdToken();
      const ws = await acceptTeamInvite(raw, token);
      upsertWorkspace(ws);
      setManualInviteToken('');
      setNotice(`Joined workspace "${ws.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (memberUid: string, nextRole: Exclude<TeamRole, 'owner'>) => {
    if (!user || !activeWorkspace) return;
    setBusy(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const ws = await updateTeamMemberRole(activeWorkspace.id, memberUid, nextRole, token);
      upsertWorkspace(ws);
      setNotice('Member role updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update member role.');
    } finally {
      setBusy(false);
    }
  };

  const handleShareProject = async () => {
    if (!user || !activeWorkspace) return;
    if (!projTitle.trim()) {
      setError('Enter a project title to share.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const token = await user.getIdToken();
      const ws = await shareTeamProject(
        activeWorkspace.id,
        {
          title: projTitle.trim(),
          type: projType,
          visibility: projVisibility,
          summary: projSummary.trim(),
        },
        token
      );
      upsertWorkspace(ws);
      setSelectedProjectId(ws.projects[0]?.id ?? '');
      setProjTitle('');
      setProjSummary('');
      setNotice(
        projVisibility === 'private'
          ? 'Added private project (visible only to you and workspace owner/admins).'
          : 'Project shared with the workspace.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add project.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateProject = async (
    projectId: string,
    updates: { status?: TeamSharedProject['status']; visibility?: 'private' | 'workspace' }
  ) => {
    if (!user || !activeWorkspace) return;
    setBusy(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const ws = await updateTeamProject(activeWorkspace.id, projectId, updates, token);
      upsertWorkspace(ws);
      setNotice('Project updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update project.');
    } finally {
      setBusy(false);
    }
  };

  const handlePostComment = async () => {
    if (!user || !activeWorkspace || !selectedProject) return;
    if (!commentBody.trim()) return;
    setBusy(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const ws = await postTeamComment(
        activeWorkspace.id,
        selectedProject.id,
        commentBody.trim(),
        token
      );
      upsertWorkspace(ws);
      setCommentBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-[760px] mx-auto px-5 py-16 text-center space-y-4 animate-nexora-in">
        <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto">
          <Users className="w-6 h-6" />
        </div>
        <h2 className="font-display text-[24px] font-bold text-[#0B1220]">
          Sign in to collaborate in Team Workspaces
        </h2>
        <p className="text-[14px] text-[#64748B] max-w-[460px] mx-auto">
          Team workspaces enforce verified authentication, expiring single-use invitations,
          role-based permissions, and strict private project access control.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold cursor-pointer"
        >
          <span>Sign In / Create Account</span>
        </button>
      </div>
    );
  }

  const canManageMembers = activeWorkspace?.myRole === 'owner' || activeWorkspace?.myRole === 'admin';
  const canEditProjects = activeWorkspace && activeWorkspace.myRole !== 'viewer';

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 animate-nexora-in">
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {notice && !error && (
        <div className="flex items-start gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-[13px] text-[#1D4ED8]">
          <Check className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar: Workspaces, Create, Accept Invite */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#E2E8F2] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold text-[#0B1220]">
                Your Workspaces
              </h2>
              <span className="text-[11.5px] font-mono text-[#64748B]">{workspaces.length}</span>
            </div>

            {loading ? (
              <div className="py-6 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
              </div>
            ) : workspaces.length === 0 ? (
              <p className="text-[12.5px] text-[#64748B] py-2">
                No workspaces yet. Create one below or accept a teammate&apos;s invite token.
              </p>
            ) : (
              <div className="space-y-1.5">
                {workspaces.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      setSelectedWsId(ws.id);
                      setSelectedProjectId(ws.projects[0]?.id ?? '');
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      activeWorkspace?.id === ws.id
                        ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A]'
                        : 'bg-[#F6F8FC] border-[#E2E8F2] text-[#0B1220] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold truncate">{ws.name}</span>
                      <span className="text-[10.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-white border border-[#E2E8F2] text-[#475569]">
                        {ROLE_LABELS[ws.myRole]}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[#64748B] mt-0.5">
                      {ws.members.length} member{ws.members.length === 1 ? '' : 's'} ·{' '}
                      {ws.projects.length} visible project{ws.projects.length === 1 ? '' : 's'}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Create Workspace */}
          <div className="bg-white border border-[#E2E8F2] rounded-xl p-4 space-y-3">
            <h3 className="font-display text-[14.5px] font-semibold text-[#0B1220] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#2563EB]" />
              <span>Create Workspace</span>
            </h3>
            <input
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="e.g. Product Launch Team"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] focus:outline-none focus:border-[#2563EB]"
            />
            <input
              value={newWsDesc}
              onChange={(e) => setNewWsDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px] focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreateWorkspace()}
              className="w-full py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
            >
              Create Workspace
            </button>
          </div>

          {/* Accept Invitation */}
          <div className="bg-[#F6F8FC] border border-[#E2E8F2] rounded-xl p-4 space-y-2.5">
            <h3 className="font-display text-[14px] font-semibold text-[#0B1220] flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-[#2563EB]" />
              <span>Accept Invitation</span>
            </h3>
            <p className="text-[11.5px] text-[#64748B]">
              Paste a single-use invite token matching your signed-in email ({user.email}).
            </p>
            <input
              value={manualInviteToken}
              onChange={(e) => setManualInviteToken(e.target.value)}
              placeholder="Paste invite token"
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[12.5px] font-mono focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAcceptInvite()}
              className="w-full py-2 rounded-lg border border-[#2563EB] text-[#2563EB] bg-white hover:bg-[#EFF6FF] text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
            >
              Join Workspace
            </button>
          </div>
        </div>

        {/* Main Workspace Panel */}
        <div className="lg:col-span-8 space-y-4">
          {!activeWorkspace ? (
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-12 text-center space-y-2">
              <Users className="w-8 h-8 text-[#2563EB] mx-auto opacity-80" />
              <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
                Select or create a workspace
              </h3>
              <p className="text-[13px] text-[#64748B] max-w-[420px] mx-auto">
                Share projects, invite teammates with role-based permissions, track status updates,
                and keep private projects strictly restricted.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
              {/* Workspace Header */}
              <div className="p-5 border-b border-[#E2E8F2] flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-[20px] font-bold text-[#0B1220]">
                      {activeWorkspace.name}
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-mono text-[#1D4ED8]">
                      {ROLE_LABELS[activeWorkspace.myRole]}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#64748B] mt-0.5">
                    {activeWorkspace.description || 'Collaborative NEXORA workspace'}
                  </p>
                </div>

                <div className="inline-flex p-1 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
                  {([
                    { id: 'projects', label: 'Projects', icon: FolderOpen },
                    { id: 'members', label: 'Members & Invites', icon: Users },
                    { id: 'activity', label: 'Activity', icon: Activity },
                  ] as const).map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium cursor-pointer ${
                          activeTab === tab.id
                            ? 'bg-white text-[#0B1220] shadow-sm border border-[#E2E8F2]'
                            : 'text-[#64748B] hover:text-[#0B1220]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PROJECTS TAB */}
              {activeTab === 'projects' && (
                <div className="p-5 space-y-5">
                  {canEditProjects && (
                    <div className="p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] space-y-3">
                      <div className="text-[13px] font-semibold text-[#0B1220]">
                        Add / Share Project
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          value={projTitle}
                          onChange={(e) => setProjTitle(e.target.value)}
                          placeholder="Project title"
                          className="sm:col-span-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                        />
                        <select
                          value={projVisibility}
                          onChange={(e) => setProjVisibility(e.target.value as 'private' | 'workspace')}
                          className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                        >
                          <option value="workspace">Shared (Workspace)</option>
                          <option value="private">Private (Restricted)</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          value={projSummary}
                          onChange={(e) => setProjSummary(e.target.value)}
                          placeholder="Brief summary or milestone note"
                          className="sm:col-span-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                        />
                        <div className="flex gap-2">
                          <select
                            value={projType}
                            onChange={(e) => setProjType(e.target.value as ProjectType)}
                            className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-[12.5px]"
                          >
                            <option value="web">Web</option>
                            <option value="app">App</option>
                            <option value="design">Design</option>
                            <option value="document">Document</option>
                            <option value="presentation">Deck</option>
                            <option value="code">Code</option>
                          </select>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleShareProject()}
                            className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12.5px] font-semibold cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeWorkspace.projects.length === 0 ? (
                    <div className="text-center py-8 text-[13px] text-[#64748B]">
                      No visible projects in this workspace yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-6 space-y-2.5">
                        {activeWorkspace.projects.map((proj) => {
                          const isSelected = selectedProject?.id === proj.id;
                          return (
                            <div
                              key={proj.id}
                              onClick={() => setSelectedProjectId(proj.id)}
                              className={`p-3.5 rounded-lg border transition-colors cursor-pointer ${
                                isSelected
                                  ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                                  : 'border-[#E2E8F2] bg-white hover:bg-[#F6F8FC]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-display text-[14.5px] font-semibold text-[#0B1220] truncate">
                                    {proj.title}
                                  </div>
                                  <div className="text-[11.5px] text-[#64748B] mt-0.5 flex items-center gap-1.5">
                                    {proj.visibility === 'private' ? (
                                      <FolderLock className="w-3.5 h-3.5 text-amber-600" />
                                    ) : (
                                      <FolderOpen className="w-3.5 h-3.5 text-[#2563EB]" />
                                    )}
                                    <span className="capitalize">{proj.visibility}</span>
                                    <span>·</span>
                                    <span className="uppercase">{proj.type}</span>
                                  </div>
                                </div>
                                {canEditProjects && (
                                  <select
                                    value={proj.status}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) =>
                                      void handleUpdateProject(proj.id, {
                                        status: e.target.value as TeamSharedProject['status'],
                                      })
                                    }
                                    className="text-[11.5px] rounded border border-[#CBD5E1] bg-white px-2 py-1"
                                  >
                                    {STATUS_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                              {proj.summary && (
                                <p className="text-[12.5px] text-[#475569] mt-2">{proj.summary}</p>
                              )}
                              {canManageMembers || proj.ownerUid === user.uid ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleUpdateProject(proj.id, {
                                      visibility:
                                        proj.visibility === 'private' ? 'workspace' : 'private',
                                    });
                                  }}
                                  className="mt-2 text-[11.5px] font-medium text-[#2563EB] hover:underline cursor-pointer"
                                >
                                  Switch to {proj.visibility === 'private' ? 'workspace shared' : 'private'}
                                </button>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>

                      {/* Comment Thread */}
                      <div className="md:col-span-6 border border-[#E2E8F2] rounded-lg flex flex-col bg-[#F6F8FC]/60 min-h-[280px]">
                        <div className="px-3.5 py-2.5 border-b border-[#E2E8F2] bg-white rounded-t-lg flex items-center gap-2 text-[12.5px] font-semibold text-[#0B1220]">
                          <MessageSquare className="w-3.5 h-3.5 text-[#2563EB]" />
                          <span className="truncate">
                            Comments: {selectedProject?.title || 'Select project'}
                          </span>
                        </div>
                        <div className="flex-1 p-3 space-y-2.5 overflow-y-auto max-h-[260px]">
                          {projectComments.length === 0 ? (
                            <p className="text-[12px] text-[#64748B] text-center py-8">
                              No comments yet on this project.
                            </p>
                          ) : (
                            projectComments.map((c) => (
                              <div
                                key={c.id}
                                className="p-2.5 rounded-lg bg-white border border-[#E2E8F2]"
                              >
                                <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                                  <span className="font-semibold text-[#0B1220]">{c.authorName}</span>
                                  <span>{new Date(c.createdAt).toLocaleString()}</span>
                                </div>
                                <p className="text-[12.5px] text-[#334155] mt-1">{c.body}</p>
                              </div>
                            ))
                          )}
                        </div>
                        {selectedProject && (
                          <div className="p-2.5 border-t border-[#E2E8F2] bg-white rounded-b-lg flex gap-2">
                            <input
                              value={commentBody}
                              onChange={(e) => setCommentBody(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  void handlePostComment();
                                }
                              }}
                              placeholder="Write an update or review note..."
                              className="flex-1 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-[12.5px]"
                            />
                            <button
                              type="button"
                              disabled={busy || !commentBody.trim()}
                              onClick={() => void handlePostComment()}
                              className="px-3 py-1.5 rounded-md bg-[#2563EB] text-white disabled:opacity-50 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* MEMBERS & INVITES TAB */}
              {activeTab === 'members' && (
                <div className="p-5 space-y-5">
                  {canManageMembers && (
                    <div className="p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[13px] font-semibold text-[#0B1220] flex items-center gap-1.5">
                          <UserPlus className="w-4 h-4 text-[#2563EB]" />
                          <span>Invite Team Member</span>
                        </div>
                        <span className="text-[11px] text-[#64748B]">
                          Single-use token · Expires in 7 days
                        </span>
                      </div>
                      <p className="text-[12px] text-[#475569]">
                        Automated email delivery requires SMTP server configuration. Share the
                        generated invite link directly with your teammate until SMTP is configured.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <input
                          type="email"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          placeholder="teammate@company.com"
                          className="sm:col-span-6 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                        />
                        <select
                          value={inviteRole}
                          onChange={(e) =>
                            setInviteRole(e.target.value as Exclude<TeamRole, 'owner'>)
                          }
                          className="sm:col-span-3 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                        >
                          <option value="admin">Admin</option>
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSendInvite()}
                          className="sm:col-span-3 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold cursor-pointer"
                        >
                          Create Invite
                        </button>
                      </div>

                      {lastInviteResult && (
                        <div className="p-3 rounded-lg bg-white border border-[#BFDBFE] space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-[#1D4ED8]">
                            <span>One-time invite link (shown once)</span>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(lastInviteResult.inviteUrl);
                                setCopiedInvite(true);
                                window.setTimeout(() => setCopiedInvite(false), 1800);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#93C5FD] text-[11.5px] cursor-pointer"
                            >
                              {copiedInvite ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedInvite ? 'Copied' : 'Copy Link'}</span>
                            </button>
                          </div>
                          <div className="text-[11.5px] font-mono break-all text-[#334155]">
                            {lastInviteResult.inviteUrl}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Active Members */}
                  <div className="space-y-2">
                    <h3 className="text-[13px] font-semibold text-[#0B1220] flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-[#2563EB]" />
                      <span>Active Members ({activeWorkspace.members.length})</span>
                    </h3>
                    <div className="divide-y divide-[#EEF2F8] border border-[#E2E8F2] rounded-lg">
                      {activeWorkspace.members.map((m) => (
                        <div
                          key={m.uid}
                          className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-[13.5px] font-semibold text-[#0B1220] truncate">
                              {m.displayName}
                            </div>
                            <div className="text-[12px] text-[#64748B] truncate">{m.email}</div>
                          </div>
                          {activeWorkspace.myRole === 'owner' && m.role !== 'owner' ? (
                            <select
                              value={m.role}
                              onChange={(e) =>
                                void handleRoleChange(
                                  m.uid,
                                  e.target.value as Exclude<TeamRole, 'owner'>
                                )
                              }
                              className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12px]"
                            >
                              <option value="admin">Admin</option>
                              <option value="editor">Editor</option>
                              <option value="viewer">Viewer</option>
                            </select>
                          ) : (
                            <span className="px-2.5 py-1 rounded-md bg-[#F6F8FC] border border-[#E2E8F2] text-[12px] font-medium text-[#334155]">
                              {ROLE_LABELS[m.role]}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Invites History */}
                  {activeWorkspace.invites.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-[13px] font-semibold text-[#0B1220]">Invitations</h3>
                      <div className="divide-y divide-[#EEF2F8] border border-[#E2E8F2] rounded-lg">
                        {activeWorkspace.invites.map((inv) => (
                          <div
                            key={inv.id}
                            className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                          >
                            <span className="font-medium text-[#0B1220]">{inv.email}</span>
                            <span className="text-[#64748B]">
                              {ROLE_LABELS[inv.role]} ·{' '}
                              <strong className="uppercase text-[11px]">{inv.status}</strong> ·
                              Expires {new Date(inv.expiresAt).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ACTIVITY TAB */}
              {activeTab === 'activity' && (
                <div className="p-5">
                  {activeWorkspace.activity.length === 0 ? (
                    <p className="text-[13px] text-[#64748B] text-center py-8">
                      No activity recorded yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#EEF2F8]">
                      {activeWorkspace.activity.map((item) => (
                        <li key={item.id} className="py-3 flex items-start justify-between gap-4">
                          <div className="text-[13px] text-[#334155]">
                            <span className="font-semibold text-[#0B1220]">{item.actorName}</span>{' '}
                            <span className="text-[#2563EB] font-medium">{item.action}</span>{' '}
                            <span>{item.detail}</span>
                          </div>
                          <span className="text-[11.5px] text-[#64748B] shrink-0">
                            {new Date(item.createdAt).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
