import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpenText,
  Bot,
  Check,
  Copy,
  GraduationCap,
  History,
  Loader2,
  Paperclip,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { ChatMarkdown, copyTextSafe } from '../components/ChatMarkdown';
import { useAuth } from '../context/AuthContext';
import {
  appendLocalMessage,
  createLocalConversation,
  deleteLocalConversation,
  getLastActiveConversationId,
  loadLocalConversations,
  loadLocalMessages,
  saveLastActiveConversationId,
} from '../lib/chatStorage';
import {
  appendChatMessage,
  createConversation,
  deleteConversationRecord,
  listConversationMessages,
  listUserConversations,
} from '../lib/firestoreService';
import { fetchHealthStatus, sendAiChat } from '../lib/platformApi';
import type {
  AgentId,
  AttachmentPayload,
  ChatMessage,
  ConversationThread,
  ModelDescriptor,
  ResponseMode,
} from '../types/platform';

interface AssistantPageProps {
  initialPrompt?: string;
  initialAttachment?: AttachmentPayload;
  initialAgent?: AgentId;
  initialConversationId?: string;
  onConsumeInitialPrompt: () => void;
}

interface FailedAttempt {
  text: string;
  attachment?: AttachmentPayload | null;
  agent: AgentId;
  responseMode: ResponseMode;
}

const RESPONSE_MODE_STORAGE_KEY = 'nexora_response_mode_v1';
const SYSTEM_INSTRUCTION_STORAGE_KEY = 'nexora_chat_system_instruction_v1';

const ROLE_PRESETS: Array<{ id: string; label: string; instruction: string }> = [
  { id: 'default', label: 'Default Role', instruction: '' },
  {
    id: 'architect',
    label: 'System Architect',
    instruction:
      'Act as a senior software architect. Break down systems into clear boundaries, trade-offs, failure modes, and pragmatic implementation steps.',
  },
  {
    id: 'reviewer',
    label: 'Code Reviewer',
    instruction:
      'Act as a strict code reviewer. Spot bugs, edge cases, readability issues, and performance pitfalls first, then propose concise refactored fixes.',
  },
  {
    id: 'tutor',
    label: 'Socratic Tutor',
    instruction:
      'Act as a patient Socratic tutor. Explain concepts clearly with concrete examples, check understanding, and ask a brief follow-up question when helpful.',
  },
  {
    id: 'strategist',
    label: 'Product Strategist',
    instruction:
      'Act as a pragmatic product strategist. Focus on user outcomes, scope discipline, risks, measurable success criteria, and prioritized next steps.',
  },
  {
    id: 'writer',
    label: 'Technical Editor',
    instruction:
      'Act as a crisp technical editor. Favor clarity, active voice, tight structure, and zero filler or hype.',
  },
];

function readStoredSystemInstruction(): string {
  try {
    return window.localStorage.getItem(SYSTEM_INSTRUCTION_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

const RESPONSE_MODE_OPTIONS: Array<{
  id: ResponseMode;
  label: string;
  shortLabel: string;
  hint: string;
  icon: typeof Zap;
}> = [
  {
    id: 'quick',
    label: 'Quick Answer',
    shortLabel: 'Quick',
    hint: 'Short, direct answers with key facts highlighted',
    icon: Zap,
  },
  {
    id: 'detailed',
    label: 'Detailed Answer',
    shortLabel: 'Detailed',
    hint: 'Structured explanations with examples & formulas',
    icon: BookOpenText,
  },
  {
    id: 'study',
    label: 'Study Mode',
    shortLabel: 'Study',
    hint: 'Step-by-step tutoring, notes & practice quiz',
    icon: GraduationCap,
  },
];

const RESPONSE_MODE_LABELS: Record<ResponseMode, string> = {
  quick: 'Quick Answer',
  detailed: 'Detailed Answer',
  study: 'Study Mode',
};

function readStoredResponseMode(): ResponseMode {
  try {
    const saved = window.localStorage.getItem(RESPONSE_MODE_STORAGE_KEY);
    if (saved === 'quick' || saved === 'detailed' || saved === 'study') {
      return saved;
    }
  } catch {
    // Ignore storage access errors (private browsing / restricted iframes)
  }
  return 'detailed';
}

const AGENT_OPTIONS: Array<{ id: AgentId; label: string; short: string }> = [
  { id: 'master', label: 'Master AI (Auto-Route)', short: 'Master AI' },
  { id: 'web', label: 'Web Development Agent', short: 'Web Dev' },
  { id: 'app', label: 'App Development Agent', short: 'App Dev' },
  { id: 'design', label: 'Design Agent', short: 'Design' },
  { id: 'writing', label: 'Writing Agent', short: 'Writing' },
  { id: 'research', label: 'Research Agent', short: 'Research' },
];

const AGENT_LABELS: Record<AgentId, string> = {
  master: 'Master AI',
  web: 'Web Dev',
  app: 'App Dev',
  design: 'Design',
  writing: 'Writing',
  research: 'Research',
};

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;
const ALLOWED_TEXT_EXT = /\.(txt|md|json|js|jsx|ts|tsx|css|html|csv|py|sql|yaml|yml|xml|sh)$/i;

export function AssistantPage({
  initialPrompt,
  initialAttachment,
  initialAgent,
  initialConversationId,
  onConsumeInitialPrompt,
}: AssistantPageProps) {
  const { user, isVerified } = useAuth();
  const isCloudPersisted = Boolean(user && isVerified);
  const storageScope = isCloudPersisted && user ? `cloud:${user.uid}` : `local:${user?.uid ?? 'guest'}`;
  const localOwnerId = user?.uid ?? 'guest';

  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(initialConversationId ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [agentId, setAgentId] = useState<AgentId>(initialAgent ?? 'master');
  const [modelId, setModelId] = useState('gemini-helium');
  const [responseMode, setResponseMode] = useState<ResponseMode>(() => readStoredResponseMode());
  const [customSystemInstruction, setCustomSystemInstruction] = useState<string>(() =>
    readStoredSystemInstruction()
  );
  const [rolePanelOpen, setRolePanelOpen] = useState(false);
  const [models, setModels] = useState<ModelDescriptor[]>([]);
  const [geminiReady, setGeminiReady] = useState<boolean | null>(null);
  const [attachment, setAttachment] = useState<AttachmentPayload | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [lastFailedAttempt, setLastFailedAttempt] = useState<FailedAttempt | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const consumedPromptRef = useRef(false);
  const restoredScopeRef = useRef<string | null>(null);
  const skipNextMessageLoadRef = useRef<string | null>(null);

  // Sync server AI health and model registry
  useEffect(() => {
    void fetchHealthStatus()
      .then((status) => {
        setGeminiReady(status.geminiConfigured);
        setModels(status.models);
      })
      .catch(() => {
        setGeminiReady(null);
      });
  }, []);

  // Persist preferred response mode across conversations and reloads
  useEffect(() => {
    try {
      window.localStorage.setItem(RESPONSE_MODE_STORAGE_KEY, responseMode);
    } catch {
      // Ignore storage access errors
    }
  }, [responseMode]);

  // Persist custom chatbot role / system instruction across reloads
  useEffect(() => {
    try {
      window.localStorage.setItem(SYSTEM_INSTRUCTION_STORAGE_KEY, customSystemInstruction);
    } catch {
      // Ignore storage access errors
    }
  }, [customSystemInstruction]);

  // Load saved conversations (Firestore for verified users, localStorage fallback otherwise)
  useEffect(() => {
    let cancelled = false;

    const loadThreads = async () => {
      setLoadingConversations(true);
      try {
        const list = isCloudPersisted && user
          ? await listUserConversations(user.uid)
          : loadLocalConversations(localOwnerId);

        if (cancelled) return;
        setConversations(list);

        if (restoredScopeRef.current !== storageScope) {
          restoredScopeRef.current = storageScope;
          if (initialConversationId) {
            setActiveConvId(initialConversationId);
            saveLastActiveConversationId(storageScope, initialConversationId);
          } else if (!initialPrompt) {
            const remembered = getLastActiveConversationId(storageScope);
            if (remembered && list.some((c) => c.id === remembered)) {
              setActiveConvId(remembered);
            } else {
              setActiveConvId(null);
              setMessages([]);
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Load conversations error:', err);
        }
      } finally {
        if (!cancelled) setLoadingConversations(false);
      }
    };

    void loadThreads();
    return () => {
      cancelled = true;
    };
  }, [initialConversationId, initialPrompt, isCloudPersisted, localOwnerId, storageScope, user]);

  // Load messages when selecting a saved conversation
  useEffect(() => {
    if (!activeConvId) return;
    if (skipNextMessageLoadRef.current === activeConvId) {
      skipNextMessageLoadRef.current = null;
      return;
    }

    let cancelled = false;
    setLoadingMessages(true);
    saveLastActiveConversationId(storageScope, activeConvId);

    const fetchMsgs = async () => {
      try {
        const loaded =
          isCloudPersisted && !activeConvId.startsWith('local-')
            ? await listConversationMessages(activeConvId)
            : loadLocalMessages(activeConvId);
        if (!cancelled) {
          setMessages(loaded);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Load messages error:', err);
          setError('Unable to load conversation messages. Please retry.');
        }
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    };

    void fetchMsgs();
    return () => {
      cancelled = true;
    };
  }, [activeConvId, isCloudPersisted, storageScope]);

  // Auto-scroll to latest message
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  // Auto-resize multiline composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [input]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_ATTACHMENT_BYTES) {
      setError('Please attach files smaller than 4 MB.');
      event.target.value = '';
      return;
    }

    const isImage = file.type.startsWith('image/');
    const isSupportedText =
      file.type.startsWith('text/') ||
      file.type === 'application/json' ||
      ALLOWED_TEXT_EXT.test(file.name);

    if (!isImage && !isSupportedText) {
      setError('Supported files: PNG/JPG/WEBP/GIF images or TXT, MD, JSON, JS/TS, CSS, HTML, CSV, PY.');
      event.target.value = '';
      return;
    }

    setError('');
    const reader = new FileReader();
    reader.onerror = () => {
      setError('Could not read the selected file. Please try another file.');
    };

    if (isImage) {
      reader.onload = () => {
        const res = String(reader.result || '');
        setAttachment({
          name: file.name,
          mimeType: file.type,
          base64Data: res.includes(',') ? res.split(',')[1] : res,
        });
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        setAttachment({
          name: file.name,
          mimeType: file.type || 'text/plain',
          textContent: String(reader.result || '').slice(0, 35000),
        });
      };
      reader.readAsText(file);
    }
    event.target.value = '';
  };

  const handleCopyMessage = (msgId: string, text: string) => {
    void copyTextSafe(text).then((ok) => {
      if (!ok) return;
      setCopiedMsgId(msgId);
      window.setTimeout(() => {
        setCopiedMsgId((current) => (current === msgId ? null : current));
      }, 1800);
    });
  };

  const executeSend = useCallback(
    async (
      promptText: string,
      promptAttachment?: AttachmentPayload | null,
      overrideAgent?: AgentId,
      options?: { isRetry?: boolean; overrideMode?: ResponseMode }
    ) => {
      const cleaned = promptText.trim();
      if (!cleaned || sending) return;
      const chosenAgent = overrideAgent ?? agentId;
      const chosenMode = options?.overrideMode ?? responseMode;

      setError('');
      setLastFailedAttempt(null);
      setSending(true);
      setInput('');
      setAttachment(null);

      let convId = activeConvId;
      const historyForApi = messages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const tempUserMsg: ChatMessage = {
        id: `tmp-u-${Date.now()}`,
        ownerId: localOwnerId,
        conversationId: convId ?? 'pending',
        role: 'user',
        content: cleaned,
        agentId: chosenAgent,
        responseMode: chosenMode,
        attachmentName: promptAttachment?.name,
        createdAt: new Date().toISOString(),
      };

      if (!options?.isRetry) {
        setMessages((prev) => [...prev, tempUserMsg]);
      }

      try {
        if (!convId) {
          if (isCloudPersisted && user) {
            const created = await createConversation({
              title: cleaned.slice(0, 64),
              agentId: chosenAgent,
              modelId,
            });
            convId = created.id;
            skipNextMessageLoadRef.current = created.id;
            setActiveConvId(created.id);
            saveLastActiveConversationId(storageScope, created.id);
            setConversations((prev) => [created, ...prev]);
          } else {
            const created = createLocalConversation({
              ownerId: localOwnerId,
              title: cleaned.slice(0, 64),
              agentId: chosenAgent,
              modelId,
            });
            convId = created.id;
            skipNextMessageLoadRef.current = created.id;
            setActiveConvId(created.id);
            saveLastActiveConversationId(storageScope, created.id);
            setConversations((prev) => [created, ...prev]);
          }
        }

        if (!options?.isRetry) {
          const userMsgToPersist: ChatMessage = { ...tempUserMsg, conversationId: convId };
          if (isCloudPersisted && !convId.startsWith('local-')) {
            await appendChatMessage(convId, {
              role: 'user',
              content: cleaned,
              agentId: chosenAgent,
              ...(promptAttachment?.name ? { attachmentName: promptAttachment.name } : {}),
            });
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? { ...c, messageCount: c.messageCount + 1, updatedAt: new Date().toISOString() }
                  : c
              )
            );
          } else {
            const updatedThread = appendLocalMessage(convId, userMsgToPersist);
            if (updatedThread) {
              setConversations((prev) => [
                updatedThread,
                ...prev.filter((c) => c.id !== updatedThread.id),
              ]);
            }
          }
        }

        const aiResult = await sendAiChat({
          message: cleaned,
          agentId: chosenAgent,
          modelId,
          responseMode: chosenMode,
          ...(customSystemInstruction.trim()
            ? { customSystemInstruction: customSystemInstruction.trim() }
            : {}),
          history: historyForApi,
          attachment: promptAttachment ?? undefined,
        });

        const assistantMsg: ChatMessage = {
          id: `tmp-a-${Date.now()}`,
          ownerId: localOwnerId,
          conversationId: convId,
          role: 'assistant',
          content: aiResult.reply,
          agentId: aiResult.agentId,
          agentLabel: aiResult.agentLabel,
          delegatedFromMaster: aiResult.delegatedFromMaster,
          routingReason: aiResult.routingReason,
          responseMode: aiResult.responseMode ?? chosenMode,
          providerUsed: aiResult.providerUsed,
          modelUsed: aiResult.modelUsed,
          fallbackUsed: aiResult.fallbackUsed,
          createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMsg]);

        if (isCloudPersisted && !convId.startsWith('local-')) {
          await appendChatMessage(convId, {
            role: 'assistant',
            content: aiResult.reply,
            agentId: aiResult.agentId,
            agentLabel: aiResult.agentLabel,
            modelUsed: aiResult.modelUsed,
            fallbackUsed: aiResult.fallbackUsed,
          });
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    agentId: aiResult.agentId,
                    messageCount: c.messageCount + 1,
                    updatedAt: new Date().toISOString(),
                  }
                : c
            )
          );
        } else {
          const updatedThread = appendLocalMessage(convId, assistantMsg);
          if (updatedThread) {
            setConversations((prev) => [
              updatedThread,
              ...prev.filter((c) => c.id !== updatedThread.id),
            ]);
          }
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to reach AI assistant. Verify server configuration and retry.';
        setError(message);
        setLastFailedAttempt({
          text: cleaned,
          attachment: promptAttachment ?? null,
          agent: chosenAgent,
          responseMode: chosenMode,
        });
      } finally {
        setSending(false);
      }
    },
    [activeConvId, agentId, customSystemInstruction, isCloudPersisted, localOwnerId, messages, modelId, responseMode, sending, storageScope, user]
  );

  useEffect(() => {
    if (initialPrompt && !consumedPromptRef.current) {
      consumedPromptRef.current = true;
      void executeSend(initialPrompt, initialAttachment, initialAgent);
      onConsumeInitialPrompt();
    }
  }, [initialPrompt, initialAttachment, initialAgent, executeSend, onConsumeInitialPrompt]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void executeSend(input, attachment);
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setError('');
    setLastFailedAttempt(null);
    setMobileHistoryOpen(false);
    saveLastActiveConversationId(storageScope, null);
    textareaRef.current?.focus();
  };

  const handleSelectConversation = (convId: string) => {
    setError('');
    setLastFailedAttempt(null);
    setActiveConvId(convId);
    setMobileHistoryOpen(false);
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      if (isCloudPersisted && !convId.startsWith('local-')) {
        await deleteConversationRecord(convId);
      } else {
        deleteLocalConversation(convId);
      }
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        setActiveConvId(null);
        setMessages([]);
        saveLastActiveConversationId(storageScope, null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete conversation.');
    }
  };

  const renderHistoryContent = () => (
    <>
      <div className="p-3 border-b border-[#E2E8F2] flex items-center gap-2">
        <button
          type="button"
          onClick={handleNewChat}
          className="flex-1 h-10 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Conversation</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileHistoryOpen(false)}
          aria-label="Close conversation history"
          className="md:hidden h-10 w-10 rounded-lg border border-[#E2E8F2] bg-white text-[#475569] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 pt-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
        {isCloudPersisted ? 'Cloud History' : 'Saved on Device'}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {loadingConversations && conversations.length === 0 ? (
          <div className="p-4 flex items-center gap-2 text-[12.5px] text-[#64748B]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
            <span>Loading conversations...</span>
          </div>
        ) : conversations.length === 0 ? (
          <div className="p-4 text-[12.5px] text-[#64748B] leading-relaxed">
            Your saved chats will appear here after your first message.
          </div>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              className={`group flex items-center gap-1 rounded-lg transition-colors ${
                activeConvId === conv.id
                  ? 'bg-white border border-[#BFDBFE] text-[#0B1220]'
                  : 'text-[#475569] hover:bg-[#EEF2F8] border border-transparent'
              }`}
            >
              <button
                type="button"
                onClick={() => handleSelectConversation(conv.id)}
                className="flex-1 min-w-0 text-left px-3 py-2.5 cursor-pointer"
              >
                <div className="text-[13px] font-medium truncate">{conv.title}</div>
                <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums truncate">
                  {AGENT_LABELS[conv.agentId] ?? conv.agentId} · {conv.messageCount} msgs
                </div>
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteConversation(conv.id)}
                aria-label={`Delete conversation ${conv.title}`}
                className="mr-1.5 p-1.5 rounded-md text-[#94A3B8] hover:text-red-600 hover:bg-red-50 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100 transition-opacity cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      {!isCloudPersisted && (
        <div className="p-3 border-t border-[#E2E8F2] text-[11.5px] text-[#64748B] leading-relaxed">
          Chats are saved in this browser and restored automatically. Sign in to sync across devices.
        </div>
      )}
    </>
  );

  return (
    <div className="h-[calc(100vh-64px)] flex bg-white overflow-hidden relative">
      {/* Desktop Conversation History Rail */}
      <aside className="hidden md:flex w-[272px] shrink-0 border-r border-[#E2E8F2] bg-[#F6F8FC] flex-col">
        {renderHistoryContent()}
      </aside>

      {/* Mobile Conversation History Drawer */}
      {mobileHistoryOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <button
            type="button"
            aria-label="Close history overlay"
            onClick={() => setMobileHistoryOpen(false)}
            className="fixed inset-0 bg-[#0B1220]/35 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 w-[82vw] max-w-[300px] h-full bg-[#F6F8FC] border-r border-[#E2E8F2] flex flex-col shadow-xl">
            {renderHistoryContent()}
          </aside>
        </div>
      )}

      {/* Main Chat Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Controls Toolbar */}
        <div className="px-3.5 sm:px-6 py-3 border-b border-[#E2E8F2] bg-white flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              aria-label="Open conversation history"
              className="md:hidden h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-[#F6F8FC] text-[#0B1220] inline-flex items-center gap-1.5 text-[12.5px] font-medium cursor-pointer"
            >
              <History className="w-4 h-4 text-[#2563EB]" />
              <span>History</span>
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              aria-label="Start new conversation"
              className="md:hidden h-9 w-9 rounded-lg bg-[#2563EB] text-white inline-flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>

            <select
              value={agentId}
              onChange={(event) => setAgentId(event.target.value as AgentId)}
              aria-label="Select specialized AI agent"
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-[#F6F8FC] text-[13px] font-medium text-[#0B1220] cursor-pointer max-w-full"
            >
              {AGENT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={modelId}
              onChange={(event) => setModelId(event.target.value)}
              aria-label="Select AI model"
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13px] text-[#334155] cursor-pointer max-w-full"
            >
              {models.length > 0 ? (
                models.map((m) => (
                  <option key={m.id} value={m.id} disabled={!m.available && m.id !== 'gemini-helium'}>
                    {m.label}
                    {!m.available
                      ? m.id === 'gemini-4-carbon' || m.id === 'gemini-4-neon'
                        ? ' (Paid key required)'
                        : ' (Setup required)'
                      : ''}
                  </option>
                ))
              ) : (
                <>
                  <option value="gemini-helium">Gemini Helium (General)</option>
                  <option value="gemini-3.5-flash-lite">Gemini Flash Lite (Fast)</option>
                  <option value="gemini-4-carbon" disabled>
                    Gemini 4 Carbon (Paid key required)
                  </option>
                  <option value="gemini-4-neon" disabled>
                    Gemini 4 Neon (Paid key required)
                  </option>
                </>
              )}
            </select>

            <button
              type="button"
              onClick={() => setRolePanelOpen((open) => !open)}
              aria-expanded={rolePanelOpen}
              className={`h-9 px-3 rounded-lg border text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                rolePanelOpen || customSystemInstruction.trim()
                  ? 'border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F6F8FC]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Role</span>
              {customSystemInstruction.trim() && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
              )}
            </button>
          </div>

          <div className="text-[12px] text-[#64748B]">
            {geminiReady === false
              ? 'Setup required: GEMINI_API_KEY missing'
              : 'Auto-fallback: Gemini Helium → Flash Lite'}
          </div>
        </div>

        {/* Collapsible System Instruction / Chatbot Role Panel */}
        {rolePanelOpen && (
          <div className="px-3.5 sm:px-6 py-3 border-b border-[#E2E8F2] bg-[#F6F8FC]">
            <div className="max-w-[820px] mx-auto space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#0B1220]">
                  System Instruction &amp; Role
                </span>
                <div className="flex items-center gap-2">
                  {customSystemInstruction.trim() && (
                    <button
                      type="button"
                      onClick={() => setCustomSystemInstruction('')}
                      className="text-[11.5px] text-[#2563EB] hover:text-[#1D4ED8] font-medium cursor-pointer"
                    >
                      Clear role
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRolePanelOpen(false)}
                    aria-label="Close role panel"
                    className="text-[#64748B] hover:text-[#0B1220] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ROLE_PRESETS.map((preset) => {
                  const isActive =
                    preset.instruction === customSystemInstruction.trim() &&
                    (preset.id !== 'default' || customSystemInstruction.trim() === '');
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setCustomSystemInstruction(preset.instruction)}
                      className={`px-2.5 py-1 rounded-md border text-[12px] font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#93C5FD] hover:text-[#1D4ED8]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <textarea
                rows={2}
                maxLength={2000}
                value={customSystemInstruction}
                onChange={(event) => setCustomSystemInstruction(event.target.value)}
                placeholder="Optional: define a specific role, tone, or rules applied across every turn of this chat..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[12.5px] text-[#0B1220] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 resize-y"
              />
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>Applied alongside your selected agent, response mode, and accuracy rules.</span>
                <span className="tabular-nums">{customSystemInstruction.length}/2000</span>
              </div>
            </div>
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
          {geminiReady === false && (
            <div className="max-w-[820px] mx-auto rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-[13.5px] text-amber-900 leading-relaxed">
                <div className="font-semibold">AI Provider Setup Required</div>
                <p className="mt-0.5 text-amber-800">
                  No server-side AI key is configured yet. Add <span className="font-mono font-medium">GEMINI_API_KEY</span>{' '}
                  in <strong>Settings → Secrets</strong> and restart the server to enable live responses. NEXORA never exposes API keys in the browser and never returns simulated replies.
                </p>
              </div>
            </div>
          )}

          {loadingMessages ? (
            <div className="max-w-[820px] mx-auto py-16 flex items-center justify-center gap-2.5 text-[14px] text-[#64748B]">
              <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
              <span>Restoring conversation...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="max-w-[680px] mx-auto pt-8 sm:pt-12 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto mb-4">
                <Bot className="w-6 h-6" />
              </div>
              <h2 className="font-display text-[24px] font-bold text-[#0B1220]">
                Master AI Assistant
              </h2>
              <p className="mt-2 text-[14.5px] text-[#475569] leading-relaxed">
                Ask anything. NEXORA automatically routes your prompt to the Web Development, App
                Development, Design, Writing, or Research agent—with multi-model fallback.
              </p>

              <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {[
                  'Write a clean TypeScript REST client with retry and timeout handling',
                  'Outline a React Native e-commerce app navigation flow and screen list',
                  'Design a crisp electric-blue and white design token system for SaaS',
                  'Compare Next.js App Router vs Vite SPA for an AI creation studio',
                ].map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => void executeSend(starter)}
                    className="p-3.5 rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] text-[13px] text-[#334155] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-[820px] mx-auto space-y-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[88%] rounded-2xl px-4 py-3.5 ${
                      msg.role === 'user'
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-[#F6F8FC] border border-[#E2E8F2] text-[#0B1220]'
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 pb-2 border-b border-[#E2E8F2]/80">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-[#2563EB]">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span title={msg.routingReason}>
                            {msg.delegatedFromMaster
                              ? `Master AI → ${msg.agentLabel ?? 'Specialist Agent'}`
                              : (msg.agentLabel ?? 'NEXORA Assistant')}
                          </span>
                          {msg.modelUsed && (
                            <span className="text-[#64748B] font-mono font-normal">
                              · {msg.modelUsed}
                              {msg.fallbackUsed ? ' (fallback)' : ''}
                            </span>
                          )}
                          {msg.responseMode && (
                            <span className="text-[#475569] bg-white border border-[#E2E8F2] px-1.5 py-0.5 rounded text-[10.5px] font-medium">
                              {RESPONSE_MODE_LABELS[msg.responseMode]}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.content)}
                          aria-label={copiedMsgId === msg.id ? 'Response copied' : 'Copy response'}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-medium text-[#475569] hover:text-[#0B1220] hover:bg-white border border-transparent hover:border-[#E2E8F2] transition-colors cursor-pointer"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#2563EB]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {msg.attachmentName && (
                      <div
                        className={`mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11.5px] ${
                          msg.role === 'user'
                            ? 'bg-white/15 text-white'
                            : 'bg-white border border-[#E2E8F2] text-[#475569]'
                        }`}
                      >
                        <Paperclip className="w-3 h-3" />
                        <span className="max-w-[240px] truncate">{msg.attachmentName}</span>
                      </div>
                    )}

                    {msg.role === 'assistant' ? (
                      <>
                        <ChatMarkdown content={msg.content} />
                        {msg.routingReason && (
                          <div className="mt-2.5 pt-2 border-t border-[#E2E8F2]/70 text-[11px] text-[#64748B]">
                            Routing: {msg.routingReason}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-[14.5px] leading-[1.6] whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start">
                  <div className="px-4 py-3 rounded-2xl bg-[#F6F8FC] border border-[#E2E8F2] inline-flex items-center gap-2.5 text-[13.5px] text-[#475569]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                    <span>Routing to specialist agent...</span>
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Error banner with retry action */}
        {error && (
          <div className="mx-4 sm:mx-6 mb-2 px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-[13px] text-red-700 flex flex-wrap items-center justify-between gap-3">
            <span className="flex-1 min-w-[180px]">{error}</span>
            <div className="flex items-center gap-2 shrink-0">
              {lastFailedAttempt && (
                <button
                  type="button"
                  onClick={() =>
                    void executeSend(
                      lastFailedAttempt.text,
                      lastFailedAttempt.attachment,
                      lastFailedAttempt.agent,
                      { isRetry: true, overrideMode: lastFailedAttempt.responseMode }
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-red-200 text-red-700 hover:bg-red-100 text-[12px] font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setLastFailedAttempt(null);
                }}
                aria-label="Dismiss error"
                className="text-red-500 hover:text-red-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="px-3.5 sm:px-6 py-3 border-t border-[#E2E8F2] bg-white"
        >
          {/* Response Mode Selector */}
          <div className="max-w-[820px] mx-auto mb-2 flex flex-wrap items-center justify-between gap-2">
            <div
              role="radiogroup"
              aria-label="AI response mode"
              className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]"
            >
              {RESPONSE_MODE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = responseMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={option.hint}
                    onClick={() => setResponseMode(option.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#0B1220] hover:bg-white/70'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{option.label}</span>
                    <span className="sm:hidden">{option.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <span className="hidden md:inline text-[11.5px] text-[#64748B]">
              {RESPONSE_MODE_OPTIONS.find((opt) => opt.id === responseMode)?.hint}
            </span>
          </div>

          <div className="max-w-[820px] mx-auto border border-[#CBD5E1] focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15 rounded-xl p-2.5 bg-white">
            {attachment && (
              <div className="mb-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#EFF6FF] text-[12px] text-[#1D4ED8]">
                <Paperclip className="w-3.5 h-3.5" />
                <span className="max-w-[240px] truncate">{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attachment"
                  className="hover:text-[#0B1220] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,.txt,.md,.json,.js,.jsx,.ts,.tsx,.css,.html,.csv,.py,.sql,.yaml,.yml,.xml,.sh"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Attach file"
                title="Attach image or code/text file (max 4 MB)"
                className="p-2 rounded-lg text-[#64748B] hover:bg-[#F6F8FC] hover:text-[#0B1220] shrink-0 cursor-pointer"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void executeSend(input, attachment);
                  }
                }}
                placeholder="Ask the Master AI or delegate a build task..."
                className="flex-1 resize-none bg-transparent py-1.5 text-[14.5px] leading-[1.5] text-[#0B1220] placeholder:text-[#94A3B8] focus:outline-none max-h-[168px]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white shrink-0 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="max-w-[820px] mx-auto mt-1.5 flex items-center justify-between text-[11px] text-[#94A3B8] px-1">
            <span>Enter to send · Shift+Enter for new line</span>
            <span className="hidden sm:inline">Images, code, Markdown, JSON, CSV (up to 4 MB)</span>
          </div>
        </form>
      </div>
    </div>
  );
}
