import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Command,
  CornerDownLeft,
  FolderOpen,
  Gamepad2,
  Globe,
  MessageSquare,
  Presentation,
  Search,
  Smartphone,
  Workflow,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  NAVIGATION_COMMANDS,
  QUICK_ACTIONS,
  formatRelativeDate,
  type CommandQuickAction,
} from '../lib/commandRegistry';
import {
  listUserConversations,
  listUserProjects,
  logUserActivity,
  markProjectOpened,
} from '../lib/firestoreService';
import type {
  AppRoute,
  ConversationThread,
  NexoraProject,
  ProjectType,
} from '../types/platform';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
  onQuickCreate?: (route: AppRoute, studioType?: ProjectType) => void;
  onOpenProject?: (project: NexoraProject) => void;
  onOpenConversation?: (conversationId: string) => void;
}

interface PaletteItem {
  id: string;
  group: 'Quick Actions' | 'Your Projects' | 'Chat History' | 'Navigate & AI Tools';
  label: string;
  description: string;
  shortcut?: string;
  icon: typeof Command;
  onSelect: () => void;
}

function getQuickIcon(id: string) {
  if (id === 'new-website') return Globe;
  if (id === 'new-app') return Smartphone;
  if (id === 'new-game') return Gamepad2;
  if (id === 'new-presentation') return Presentation;
  if (id === 'open-canvas') return Workflow;
  if (id === 'new-chat') return Bot;
  return ArrowRight;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onQuickCreate,
  onOpenProject,
  onOpenConversation,
}: CommandPaletteProps) {
  const { user, isVerified } = useAuth();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [projects, setProjects] = useState<NexoraProject[]>([]);
  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const frame = requestAnimationFrame(() => inputRef.current?.focus());

    if (!user || !isVerified) {
      setProjects([]);
      setConversations([]);
      return () => cancelAnimationFrame(frame);
    }

    let cancelled = false;
    setLoadingData(true);
    void Promise.all([listUserProjects(user.uid), listUserConversations(user.uid)])
      .then(([proj, convs]) => {
        if (!cancelled) {
          setProjects(proj);
          setConversations(convs);
        }
      })
      .catch(() => {
        // Keep navigation & quick actions usable even if read fails
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [open, user, isVerified]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const out: PaletteItem[] = [];

    const runAction = (action: CommandQuickAction) => {
      onClose();
      if (user && isVerified) {
        void logUserActivity(user.uid, {
          kind: action.category === 'create' ? 'project' : 'navigation',
          status: 'completed',
          title: action.label,
          detail: `Launched via Command Palette (${action.description})`,
          targetRoute: action.route,
        });
      }
      if (action.studioType && onQuickCreate) {
        onQuickCreate(action.route, action.studioType);
      } else {
        onNavigate(action.route);
      }
    };

    // 1. Quick Actions
    for (const action of QUICK_ACTIONS) {
      const hay = `${action.label} ${action.description} ${action.keywords.join(' ')}`.toLowerCase();
      if (!q || hay.includes(q)) {
        out.push({
          id: `qa-${action.id}`,
          group: 'Quick Actions',
          label: action.label,
          description: action.description,
          shortcut: action.shortcut,
          icon: getQuickIcon(action.id),
          onSelect: () => runAction(action),
        });
      }
    }

    // 2. Real User Projects (strictly owner-scoped)
    const matchedProjects = projects
      .filter((p) => !p.archived)
      .filter((p) => {
        if (!q) return p.pinned || p.favorite || projects.indexOf(p) < 5;
        const hay = `${p.title} ${p.summary} ${p.type} ${(p.tags ?? []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, q ? 8 : 5);

    for (const proj of matchedProjects) {
      out.push({
        id: `proj-${proj.id}`,
        group: 'Your Projects',
        label: proj.title,
        description: `${proj.type.toUpperCase()} · ${proj.status === 'published' ? 'Published' : 'Draft'} · ${formatRelativeDate(proj.updatedAt)}`,
        icon: FolderOpen,
        onSelect: () => {
          onClose();
          if (user && isVerified) {
            void markProjectOpened(proj.id);
            void logUserActivity(user.uid, {
              kind: 'project',
              status: 'completed',
              title: `Opened "${proj.title}"`,
              detail: 'Opened from Command Palette',
              targetRoute: 'coder',
              targetId: proj.id,
            });
          }
          if (onOpenProject) {
            onOpenProject(proj);
          } else {
            onNavigate('command-center');
          }
        },
      });
    }

    // 3. Real User Conversations
    const matchedConvs = conversations
      .filter((c) => {
        if (!q) return conversations.indexOf(c) < 3;
        return `${c.title} ${c.agentId}`.toLowerCase().includes(q);
      })
      .slice(0, q ? 6 : 3);

    for (const conv of matchedConvs) {
      out.push({
        id: `conv-${conv.id}`,
        group: 'Chat History',
        label: conv.title,
        description: `${conv.agentId} · ${conv.messageCount} messages · ${formatRelativeDate(conv.updatedAt)}`,
        icon: MessageSquare,
        onSelect: () => {
          onClose();
          if (user && isVerified) {
            void logUserActivity(user.uid, {
              kind: 'chat',
              status: 'completed',
              title: `Revisited chat "${conv.title}"`,
              detail: 'Opened from Command Palette',
              targetRoute: 'chat',
              targetId: conv.id,
            });
          }
          if (onOpenConversation) {
            onOpenConversation(conv.id);
          } else {
            onNavigate('chat');
          }
        },
      });
    }

    // 4. Navigation & AI Tools
    for (const nav of NAVIGATION_COMMANDS) {
      const hay = `${nav.label} ${nav.description} ${nav.keywords.join(' ')}`.toLowerCase();
      if (!q || hay.includes(q)) {
        out.push({
          id: `nav-${nav.id}`,
          group: 'Navigate & AI Tools',
          label: nav.label,
          description: nav.description,
          shortcut: nav.shortcut,
          icon: ArrowRight,
          onSelect: () => runAction(nav),
        });
      }
    }

    return out;
  }, [query, projects, conversations, user, isVerified, onClose, onNavigate, onQuickCreate, onOpenProject, onOpenConversation]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, items.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          items.length === 0 ? 0 : (prev - 1 + items.length) % items.length
        );
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onClose]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector<HTMLElement>(`[data-idx="${activeIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (!open) return null;

  const groupedOrder: PaletteItem['group'][] = [
    'Quick Actions',
    'Your Projects',
    'Chat History',
    'Navigate & AI Tools',
  ];

  let runningIdx = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] sm:pt-[12vh] px-4 bg-[#0B1220]/55 backdrop-blur-[2px] animate-nexora-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="NEXORA Command Palette"
    >
      <div
        className="w-full max-w-[640px] bg-white border border-[#E2E8F2] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[76vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E2E8F2]">
          <Search className="w-4 h-4 text-[#2563EB] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, chats, AI tools, or launch an action..."
            aria-label="Command search"
            className="flex-1 bg-transparent text-[14.5px] text-[#0B1220] placeholder:text-[#94A3B8] focus:outline-none border-0 p-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="p-1 rounded-md text-[#64748B] hover:text-[#0B1220] hover:bg-[#F6F8FC] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-mono text-[#64748B] border border-[#E2E8F2] rounded px-1.5 py-0.5 hover:bg-[#F6F8FC] cursor-pointer shrink-0"
          >
            Esc
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} className="flex-1 overflow-y-auto py-2">
          {loadingData && items.length === 0 && (
            <div className="px-4 py-6 text-center text-[13px] text-[#64748B]">
              Loading your workspace items...
            </div>
          )}

          {!loadingData && items.length === 0 && (
            <div className="px-4 py-10 text-center space-y-1.5">
              <div className="text-[14px] font-medium text-[#0B1220]">No matching commands</div>
              <div className="text-[12.5px] text-[#64748B]">
                Try searching for a page name, project title, or quick action.
              </div>
            </div>
          )}

          {groupedOrder.map((group) => {
            const groupItems = items.filter((it) => it.group === group);
            if (groupItems.length === 0) return null;
            return (
              <div key={group} className="pb-2">
                <div className="px-4 py-1.5 text-[11.5px] font-semibold text-[#64748B]">
                  {group}
                </div>
                {groupItems.map((item) => {
                  const idx = runningIdx++;
                  const active = idx === activeIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-idx={idx}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.onSelect}
                      className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        active ? 'bg-[#EFF6FF] text-[#0B1220]' : 'text-[#334155] hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#2563EB]' : 'text-[#64748B]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-medium text-[#0B1220] truncate">
                            {item.label}
                          </div>
                          <div className="text-[12px] text-[#64748B] truncate">
                            {item.description}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.shortcut && (
                          <span className="hidden sm:inline font-mono text-[11px] text-[#64748B]">
                            {item.shortcut}
                          </span>
                        )}
                        {active && <CornerDownLeft className="w-3.5 h-3.5 text-[#2563EB]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 border-t border-[#E2E8F2] bg-[#F6F8FC] flex items-center justify-between gap-3 text-[11.5px] text-[#64748B]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>Enter Open</span>
            <span>Esc Close</span>
          </div>
          {!user && <span>Sign in to include private projects & chats</span>}
          {user && isVerified && loadingData && <span>Syncing workspace…</span>}
        </div>
      </div>
    </div>
  );
}
