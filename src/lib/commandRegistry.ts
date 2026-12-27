import type {
  AppRoute,
  ConversationThread,
  GlobalSearchResult,
  NexoraProject,
  ProjectFile,
  ProjectType,
} from '../types/platform';
import { NEXORA_MODULES } from './platformModules';

export type DateFilterPreset = 'all' | 'today' | '7d' | '30d';

export interface CommandQuickAction {
  id: string;
  label: string;
  description: string;
  route: AppRoute;
  studioType?: ProjectType;
  shortcut?: string;
  keywords: string[];
  category: 'create' | 'navigate';
}

export const FOLDER_COLORS = [
  { name: 'Electric Blue', hex: '#2563EB' },
  { name: 'Deep Navy', hex: '#0B1220' },
  { name: 'Sky Blue', hex: '#0284C7' },
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Amber', hex: '#D97706' },
];

export const QUICK_ACTIONS: CommandQuickAction[] = [
  {
    id: 'new-website',
    label: 'New Website',
    description: 'Generate a responsive website in Creation Studio',
    route: 'studio',
    studioType: 'web',
    shortcut: 'W',
    keywords: ['create', 'site', 'landing', 'web', 'html'],
    category: 'create',
  },
  {
    id: 'new-app',
    label: 'New Application',
    description: 'Build a React Native & Expo app in Mobile Builder',
    route: 'mobile',
    shortcut: 'A',
    keywords: ['create', 'mobile', 'app', 'expo', 'ios', 'android'],
    category: 'create',
  },
  {
    id: 'new-game',
    label: 'New Game',
    description: 'Create and playtest a 2D HTML5 game',
    route: 'games',
    shortcut: 'G',
    keywords: ['create', 'game', 'arcade', 'canvas', 'play'],
    category: 'create',
  },
  {
    id: 'new-presentation',
    label: 'Generate Presentation',
    description: 'Build editable slides with PPTX & PDF export',
    route: 'presentations',
    shortcut: 'P',
    keywords: ['slides', 'deck', 'pptx', 'pitch', 'powerpoint'],
    category: 'create',
  },
  {
    id: 'open-canvas',
    label: 'Open AI Canvas',
    description: 'Mind maps, flowcharts, diagrams, and brainstorming',
    route: 'canvas',
    shortcut: 'C',
    keywords: ['canvas', 'mindmap', 'flowchart', 'diagram', 'notes'],
    category: 'create',
  },
  {
    id: 'new-chat',
    label: 'New AI Conversation',
    description: 'Ask the Master AI Assistant across all 5 specialists',
    route: 'chat',
    shortcut: 'N',
    keywords: ['assistant', 'chat', 'ask', 'ai', 'prompt'],
    category: 'create',
  },
];

export const NAVIGATION_COMMANDS: CommandQuickAction[] = [
  {
    id: 'nav-command-center',
    label: 'Command Center',
    description: 'Unified projects, search, folders, and activity hub',
    route: 'command-center',
    keywords: ['home', 'hub', 'organize', 'folders', 'search'],
    category: 'navigate',
  },
  {
    id: 'nav-dashboard',
    label: 'Dashboard',
    description: 'Workspace overview and saved items',
    route: 'dashboard',
    keywords: ['overview', 'stats', 'main'],
    category: 'navigate',
  },
  ...NEXORA_MODULES.map((mod) => ({
    id: `nav-${mod.key}`,
    label: mod.title,
    description: mod.shortDesc,
    route: mod.route,
    keywords: [mod.key, mod.category, mod.tier, mod.shortDesc.toLowerCase()],
    category: 'navigate' as const,
  })),
  {
    id: 'nav-live-translate',
    label: 'Live Translation',
    description: 'Real-time speech-to-speech translation across 70+ languages',
    route: 'live-translate',
    keywords: ['translate', 'voice', 'speech', 'audio', 'language', 'live', 'interpreter'],
    category: 'navigate',
  },
  {
    id: 'nav-relay-drift',
    label: 'Relay Drift',
    description: 'Play the full-screen 2D kinetic arena dodger game',
    route: 'relay-drift',
    keywords: ['game', 'play', 'arcade', 'dodge', 'relay', 'drift'],
    category: 'navigate',
  },
  {
    id: 'nav-sunward-spire',
    label: 'Sunward Spire (3D)',
    description: 'Play the full-screen 3D sunlit canyon glider game',
    route: 'sunward-spire',
    keywords: ['game', '3d', 'glider', 'canyon', 'play', 'sunward', 'spire', 'threejs'],
    category: 'navigate',
  },
  {
    id: 'nav-emerald-trick',
    label: 'Emerald Trick',
    description: 'Play the classic green-felt trick-taking card game vs AI',
    route: 'emerald-trick',
    keywords: ['game', 'card', 'cards', 'trick', 'trump', 'emerald', 'table', 'spades'],
    category: 'navigate',
  },
  {
    id: 'nav-downloads',
    label: 'Download Center',
    description: 'View, filter, re-download, and manage exported files',
    route: 'downloads',
    keywords: ['export', 'download', 'zip', 'pdf', 'pptx', 'docx', 'history', 'files'],
    category: 'navigate',
  },
  {
    id: 'nav-billing',
    label: 'Plans & Billing',
    description: 'Subscriptions, invoices, and payment setup',
    route: 'billing',
    keywords: ['payment', 'pro', 'invoice', 'jazzcash', 'easypaisa', 'stripe'],
    category: 'navigate',
  },
  {
    id: 'nav-profile',
    label: 'Profile',
    description: 'Account details and connected service status',
    route: 'profile',
    keywords: ['account', 'user', 'model'],
    category: 'navigate',
  },
  {
    id: 'nav-settings',
    label: 'Settings & Personalization',
    description: 'Branding, typography, theme, layout, language, and security',
    route: 'settings',
    shortcut: ',',
    keywords: ['theme', 'dark', 'logo', 'font', 'password', 'sessions', 'accessibility'],
    category: 'navigate',
  },
];

export function matchesDateFilter(isoDate: string | undefined, preset: DateFilterPreset): boolean {
  if (preset === 'all') return true;
  if (!isoDate) return false;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return false;
  const diffMs = Date.now() - ts;
  if (preset === 'today') return diffMs <= 24 * 60 * 60 * 1000;
  if (preset === '7d') return diffMs <= 7 * 24 * 60 * 60 * 1000;
  if (preset === '30d') return diffMs <= 30 * 24 * 60 * 60 * 1000;
  return true;
}

export function formatRelativeDate(isoDate?: string): string {
  if (!isoDate) return '—';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '—';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: diffDay > 330 ? 'numeric' : undefined,
  });
}

function makeSnippet(text: string, q: string): string | undefined {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(q);
  if (idx === -1) return undefined;
  const start = Math.max(0, idx - 32);
  const end = Math.min(text.length, idx + q.length + 56);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end).replace(/\s+/g, ' ').trim()}${suffix}`;
}

export function runGlobalSearch(input: {
  query: string;
  projects: NexoraProject[];
  filesByProject: Record<string, ProjectFile[]>;
  conversations: ConversationThread[];
  typeFilter: 'all' | ProjectType | 'conversation' | 'file';
  dateFilter: DateFilterPreset;
  includeArchived?: boolean;
}): GlobalSearchResult[] {
  const q = input.query.trim().toLowerCase();
  const results: GlobalSearchResult[] = [];
  const projectMap = new Map<string, NexoraProject>();
  for (const p of input.projects) projectMap.set(p.id, p);

  // 1. Projects & documents
  if (
    input.typeFilter === 'all' ||
    (input.typeFilter !== 'conversation' && input.typeFilter !== 'file')
  ) {
    for (const proj of input.projects) {
      if (!input.includeArchived && proj.archived) continue;
      if (input.typeFilter !== 'all' && proj.type !== input.typeFilter) continue;
      if (!matchesDateFilter(proj.updatedAt, input.dateFilter)) continue;

      const tagsJoined = (proj.tags ?? []).join(' ').toLowerCase();
      const hay = `${proj.title} ${proj.summary} ${proj.type} ${tagsJoined}`.toLowerCase();
      if (!q || hay.includes(q)) {
        results.push({
          id: `proj-${proj.id}`,
          kind: 'project',
          title: proj.title,
          subtitle: `${proj.type.toUpperCase()} · ${proj.status === 'published' ? 'Published' : 'Draft'}${
            proj.tags && proj.tags.length > 0 ? ` · ${proj.tags.slice(0, 2).join(', ')}` : ''
          }`,
          date: proj.updatedAt,
          projectType: proj.type,
          project: proj,
          matchedSnippet: q ? makeSnippet(proj.summary, q) : undefined,
        });
      }
    }
  }

  // 2. Project files (when indexed)
  if (input.typeFilter === 'all' || input.typeFilter === 'file') {
    for (const [projectId, files] of Object.entries(input.filesByProject)) {
      const parent = projectMap.get(projectId);
      if (!parent) continue;
      if (!input.includeArchived && parent.archived) continue;
      for (const file of files) {
        if (!matchesDateFilter(file.updatedAt ?? parent.updatedAt, input.dateFilter)) continue;
        const hayPath = `${file.path} ${file.language} ${parent.title}`.toLowerCase();
        const contentMatch = q.length >= 2 && file.content.toLowerCase().includes(q);
        if (!q || hayPath.includes(q) || contentMatch) {
          results.push({
            id: `file-${projectId}-${file.id}`,
            kind: 'file',
            title: file.path,
            subtitle: `File in ${parent.title} · ${file.language}`,
            date: file.updatedAt ?? parent.updatedAt,
            projectType: parent.type,
            project: parent,
            matchedSnippet: contentMatch ? makeSnippet(file.content, q) : undefined,
          });
        }
      }
    }
  }

  // 3. Conversations (chat history)
  if (input.typeFilter === 'all' || input.typeFilter === 'conversation') {
    for (const conv of input.conversations) {
      if (!matchesDateFilter(conv.updatedAt, input.dateFilter)) continue;
      const hay = `${conv.title} ${conv.agentId} ${conv.modelId}`.toLowerCase();
      if (!q || hay.includes(q)) {
        results.push({
          id: `conv-${conv.id}`,
          kind: 'conversation',
          title: conv.title,
          subtitle: `${conv.agentId} agent · ${conv.messageCount} messages`,
          date: conv.updatedAt,
          conversationId: conv.id,
        });
      }
    }
  }

  // 4. AI Tools (only when searching with a query and type is 'all')
  if (q && input.typeFilter === 'all' && input.dateFilter === 'all') {
    for (const mod of NEXORA_MODULES) {
      const hay = `${mod.title} ${mod.shortDesc} ${mod.category}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({
          id: `tool-${mod.key}`,
          kind: 'tool',
          title: mod.title,
          subtitle: mod.shortDesc,
          route: mod.route,
        });
      }
    }
  }

  // Sort: exact title matches first, then most recent date
  return results.sort((a, b) => {
    if (q) {
      const aStarts = a.title.toLowerCase().startsWith(q) ? 1 : 0;
      const bStarts = b.title.toLowerCase().startsWith(q) ? 1 : 0;
      if (aStarts !== bStarts) return bStarts - aStarts;
    }
    const ta = a.date ? Date.parse(a.date) : 0;
    const tb = b.date ? Date.parse(b.date) : 0;
    return tb - ta;
  });
}

export function getSearchSuggestions(input: {
  query: string;
  projects: NexoraProject[];
  conversations: ConversationThread[];
}): string[] {
  const q = input.query.trim().toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (val: string) => {
    const clean = val.trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key) && (!q || key.includes(q))) {
      seen.add(key);
      out.push(clean);
    }
  };
  input.projects.forEach((p) => {
    if (!p.archived) push(p.title);
    (p.tags ?? []).forEach((t) => push(t));
  });
  input.conversations.forEach((c) => push(c.title));
  NEXORA_MODULES.forEach((m) => push(m.title));
  return out.slice(0, 6);
}
