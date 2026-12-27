import type { AgentId, ChatMessage, ConversationThread } from '../types/platform';

const CHATS_STORAGE_KEY = 'nexora_local_chats_v1';
const LAST_CONV_STORAGE_KEY = 'nexora_last_conv_v1';
const MAX_LOCAL_CONVERSATIONS = 30;
const MAX_MESSAGES_PER_CONVERSATION = 80;

interface LocalChatRecord {
  thread: ConversationThread;
  messages: ChatMessage[];
}

function readLocalStore(): Record<string, LocalChatRecord> {
  try {
    const raw = window.localStorage.getItem(CHATS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, LocalChatRecord>;
  } catch {
    return {};
  }
}

function writeLocalStore(store: Record<string, LocalChatRecord>): void {
  try {
    const entries = Object.values(store)
      .sort((a, b) =>
        String(b.thread.updatedAt ?? '').localeCompare(String(a.thread.updatedAt ?? ''))
      )
      .slice(0, MAX_LOCAL_CONVERSATIONS);

    const pruned: Record<string, LocalChatRecord> = {};
    for (const entry of entries) {
      pruned[entry.thread.id] = {
        thread: entry.thread,
        messages: entry.messages.slice(-MAX_MESSAGES_PER_CONVERSATION),
      };
    }

    window.localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(pruned));
  } catch {
    // Ignore storage quota or private browsing write failures
  }
}

export function loadLocalConversations(ownerId = 'guest'): ConversationThread[] {
  const store = readLocalStore();
  return Object.values(store)
    .filter((entry) => entry.thread.ownerId === ownerId)
    .map((entry) => entry.thread)
    .sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')));
}

export function loadLocalMessages(conversationId: string): ChatMessage[] {
  const store = readLocalStore();
  return store[conversationId]?.messages ?? [];
}

export function createLocalConversation(input: {
  ownerId?: string;
  title: string;
  agentId: AgentId;
  modelId: string;
}): ConversationThread {
  const now = new Date().toISOString();
  const id = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const thread: ConversationThread = {
    id,
    ownerId: input.ownerId ?? 'guest',
    title: input.title.trim().slice(0, 100) || 'New Conversation',
    agentId: input.agentId,
    modelId: input.modelId,
    messageCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const store = readLocalStore();
  store[id] = { thread, messages: [] };
  writeLocalStore(store);
  return thread;
}

export function appendLocalMessage(conversationId: string, msg: ChatMessage): ConversationThread | null {
  const store = readLocalStore();
  const record = store[conversationId];
  if (!record) return null;

  const updatedMessages = [...record.messages, msg].slice(-MAX_MESSAGES_PER_CONVERSATION);
  const updatedThread: ConversationThread = {
    ...record.thread,
    agentId: msg.role === 'assistant' ? msg.agentId : record.thread.agentId,
    messageCount: record.thread.messageCount + 1,
    updatedAt: new Date().toISOString(),
  };

  store[conversationId] = {
    thread: updatedThread,
    messages: updatedMessages,
  };
  writeLocalStore(store);
  return updatedThread;
}

export function deleteLocalConversation(conversationId: string): void {
  const store = readLocalStore();
  if (!(conversationId in store)) return;
  delete store[conversationId];
  writeLocalStore(store);
}

export function saveLastActiveConversationId(scopeKey: string, conversationId: string | null): void {
  try {
    const raw = window.localStorage.getItem(LAST_CONV_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    if (conversationId) {
      map[scopeKey] = conversationId;
    } else {
      delete map[scopeKey];
    }
    window.localStorage.setItem(LAST_CONV_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage failures
  }
}

export function getLastActiveConversationId(scopeKey: string): string | null {
  try {
    const raw = window.localStorage.getItem(LAST_CONV_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[scopeKey] === 'string' ? map[scopeKey] : null;
  } catch {
    return null;
  }
}
