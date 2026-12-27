import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  increment,
} from 'firebase/firestore';
import type {
  ActivityEvent,
  ActivityKind,
  ActivityStatus,
  AppRoute,
  BillingOrderRecord,
  ChatMessage,
  ConversationThread,
  DeviceSessionRecord,
  ExportFormat,
  ExportHistoryRecord,
  NexoraProject,
  PaymentProviderId,
  ProjectFile,
  ProjectFolder,
  ProjectType,
  ProjectVersionFileSnapshot,
  ProjectVersionRecord,
  PublishedSiteRecord,
  UserProfile,
  UserSettings,
} from '../types/platform';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { HEX_COLOR_RE, mergeWithDefaultSettings } from './settingsDefaults';

function formatTimestamp(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function slugifyTitle(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'nexora-site'}-${suffix}`;
}

export async function ensureUserProfile(input: {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}): Promise<UserProfile> {
  const path = `users/${input.uid}`;
  try {
    const ref = doc(db, 'users', input.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const profilePayload = {
      ownerId: input.uid,
      displayName: (input.displayName || 'NEXORA Creator').slice(0, 120),
      email: input.email.slice(0, 180),
      ...(input.photoURL ? { photoURL: input.photoURL.slice(0, 500) } : {}),
      plan: 'free' as const,
      billingCycle: 'none' as const,
      preferredModel: 'gemini-helium',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, profilePayload);
    return {
      ...profilePayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: { displayName?: string; preferredModel?: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...(updates.displayName !== undefined
        ? { displayName: updates.displayName.trim().slice(0, 120) || 'NEXORA Creator' }
        : {}),
      ...(updates.preferredModel !== undefined
        ? { preferredModel: updates.preferredModel.slice(0, 80) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Projects ----------

export async function listUserProjects(uid: string): Promise<NexoraProject[]> {
  const path = 'projects';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'Untitled'),
        type: (data.type as ProjectType) ?? 'web',
        summary: String(data.summary ?? ''),
        previewHtml: typeof data.previewHtml === 'string' ? data.previewHtml : undefined,
        status: data.status === 'published' ? 'published' : 'draft',
        publishedSlug: typeof data.publishedSlug === 'string' ? data.publishedSlug : undefined,
        folderId: typeof data.folderId === 'string' ? data.folderId : undefined,
        pinned: Boolean(data.pinned),
        favorite: Boolean(data.favorite),
        archived: Boolean(data.archived),
        tags: Array.isArray(data.tags)
          ? data.tags
              .filter((t): t is string => typeof t === 'string')
              .map((t) => t.trim().slice(0, 32))
              .filter(Boolean)
              .slice(0, 10)
          : [],
        lastOpenedAt:
          data.lastOpenedAt !== undefined ? formatTimestamp(data.lastOpenedAt) : undefined,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProjectWithFiles(input: {
  title: string;
  type: ProjectType;
  summary: string;
  previewHtml?: string;
  files: Array<{ path: string; language: string; content: string }>;
}): Promise<{ project: NexoraProject; files: ProjectFile[] }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to save projects.');

  const projectId = generateId('proj');
  const projectRef = doc(db, 'projects', projectId);

  try {
    const batch = writeBatch(db);
    batch.set(projectRef, {
      ownerId: uid,
      title: input.title.trim().slice(0, 140) || 'Untitled Project',
      type: input.type,
      summary: input.summary.slice(0, 400),
      ...(input.previewHtml ? { previewHtml: input.previewHtml.slice(0, 195000) } : {}),
      status: 'draft',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const createdFiles: ProjectFile[] = [];
    for (const file of input.files.slice(0, 12)) {
      const fileId = generateId('file');
      const fileRef = doc(db, 'projects', projectId, 'files', fileId);
      const safePath = file.path.slice(0, 180);
      const safeLang = file.language.slice(0, 40);
      const safeContent = file.content.slice(0, 145000);
      batch.set(fileRef, {
        ownerId: uid,
        projectId,
        path: safePath,
        language: safeLang,
        content: safeContent,
        updatedAt: serverTimestamp(),
      });
      createdFiles.push({
        id: fileId,
        ownerId: uid,
        projectId,
        path: safePath,
        language: safeLang,
        content: safeContent,
        updatedAt: new Date().toISOString(),
      });
    }

    await batch.commit();

    return {
      project: {
        id: projectId,
        ownerId: uid,
        title: input.title.trim().slice(0, 140) || 'Untitled Project',
        type: input.type,
        summary: input.summary.slice(0, 400),
        previewHtml: input.previewHtml?.slice(0, 195000),
        status: 'draft',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      files: createdFiles,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}`);
  }
}

export async function updateProjectPreview(
  projectId: string,
  updates: { title?: string; summary?: string; previewHtml?: string }
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      ...(updates.title !== undefined ? { title: updates.title.slice(0, 140) } : {}),
      ...(updates.summary !== undefined ? { summary: updates.summary.slice(0, 400) } : {}),
      ...(updates.previewHtml !== undefined
        ? { previewHtml: updates.previewHtml.slice(0, 195000) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectRecord(projectId: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listProjectFiles(projectId: string): Promise<ProjectFile[]> {
  const path = `projects/${projectId}/files`;
  try {
    const q = query(collection(db, 'projects', projectId, 'files'), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          projectId: String(data.projectId ?? projectId),
          path: String(data.path ?? 'index.html'),
          language: String(data.language ?? 'html'),
          content: String(data.content ?? ''),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      })
      .sort((a, b) => a.path.localeCompare(b.path));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProjectFile(
  projectId: string,
  fileId: string,
  data: { path: string; language: string; content: string }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to save files.');
  const path = `projects/${projectId}/files/${fileId}`;
  try {
    const ref = doc(db, 'projects', projectId, 'files', fileId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        path: data.path.slice(0, 180),
        language: data.language.slice(0, 40),
        content: data.content.slice(0, 145000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        projectId,
        path: data.path.slice(0, 180),
        language: data.language.slice(0, 40),
        content: data.content.slice(0, 145000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Conversations & Chat Messages ----------

export async function listUserConversations(uid: string): Promise<ConversationThread[]> {
  const path = 'conversations';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'New Chat'),
        agentId: (data.agentId as ConversationThread['agentId']) ?? 'master',
        modelId: String(data.modelId ?? 'gemini-helium'),
        messageCount: Number(data.messageCount ?? 0),
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createConversation(input: {
  title: string;
  agentId: ConversationThread['agentId'];
  modelId: string;
}): Promise<ConversationThread> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to save conversations.');
  const id = generateId('conv');
  const path = `conversations/${id}`;
  try {
    await setDoc(doc(db, 'conversations', id), {
      ownerId: uid,
      title: input.title.trim().slice(0, 140) || 'New Conversation',
      agentId: input.agentId,
      modelId: input.modelId.slice(0, 80),
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      title: input.title.trim().slice(0, 140) || 'New Conversation',
      agentId: input.agentId,
      modelId: input.modelId,
      messageCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listConversationMessages(conversationId: string): Promise<ChatMessage[]> {
  const path = `conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? ''),
        conversationId: String(data.conversationId ?? conversationId),
        role: data.role === 'assistant' ? 'assistant' : 'user',
        content: String(data.content ?? ''),
        agentId: (data.agentId as ChatMessage['agentId']) ?? 'master',
        agentLabel: typeof data.agentLabel === 'string' ? data.agentLabel : undefined,
        modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : undefined,
        fallbackUsed: Boolean(data.fallbackUsed),
        attachmentName: typeof data.attachmentName === 'string' ? data.attachmentName : undefined,
        createdAt: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function appendChatMessage(
  conversationId: string,
  msg: Omit<ChatMessage, 'id' | 'ownerId' | 'conversationId' | 'createdAt'>
): Promise<ChatMessage> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to persist messages.');
  const msgId = generateId('msg');
  const path = `conversations/${conversationId}/messages/${msgId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', conversationId, 'messages', msgId), {
      ownerId: uid,
      conversationId,
      role: msg.role,
      content: msg.content.slice(0, 99000),
      agentId: msg.agentId,
      ...(msg.agentLabel ? { agentLabel: msg.agentLabel.slice(0, 60) } : {}),
      ...(msg.modelUsed ? { modelUsed: msg.modelUsed.slice(0, 80) } : {}),
      ...(msg.fallbackUsed !== undefined ? { fallbackUsed: msg.fallbackUsed } : {}),
      ...(msg.attachmentName ? { attachmentName: msg.attachmentName.slice(0, 160) } : {}),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'conversations', conversationId), {
      messageCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id: msgId,
      ownerId: uid,
      conversationId,
      ...msg,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteConversationRecord(conversationId: string): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    const msgsSnap = await getDocs(
      query(collection(db, 'conversations', conversationId, 'messages'), limit(200))
    );
    const batch = writeBatch(db);
    msgsSnap.docs.forEach((msgDoc) => {
      batch.delete(msgDoc.ref);
    });
    batch.delete(doc(db, 'conversations', conversationId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Publishing ----------

export async function publishWebsiteProject(input: {
  projectId: string;
  title: string;
  html: string;
  existingSlug?: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to publish websites.');

  const slug = input.existingSlug || slugifyTitle(input.title);
  const path = `publishedSites/${slug}`;
  try {
    const siteRef = doc(db, 'publishedSites', slug);
    const existingSnap = await getDoc(siteRef);

    if (existingSnap.exists()) {
      await updateDoc(siteRef, {
        title: input.title.slice(0, 140),
        html: input.html.slice(0, 240000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(siteRef, {
        ownerId: uid,
        projectId: input.projectId,
        slug,
        title: input.title.slice(0, 140),
        html: input.html.slice(0, 240000),
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await updateDoc(doc(db, 'projects', input.projectId), {
      status: 'published',
      publishedSlug: slug,
      updatedAt: serverTimestamp(),
    });

    return slug;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getPublishedSite(slug: string): Promise<PublishedSiteRecord | null> {
  const path = `publishedSites/${slug}`;
  try {
    const snap = await getDoc(doc(db, 'publishedSites', slug));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ownerId: String(data.ownerId ?? ''),
      projectId: String(data.projectId ?? ''),
      slug: String(data.slug ?? slug),
      title: String(data.title ?? 'Published Site'),
      html: String(data.html ?? ''),
      publishedAt: formatTimestamp(data.publishedAt),
      updatedAt: formatTimestamp(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---------- Billing Orders ----------

export async function recordBillingOrder(input: {
  orderId?: string;
  cycle: 'monthly' | 'yearly';
  provider: PaymentProviderId;
  amountUsd: number;
  currency: 'USD' | 'PKR';
  status: 'pending_provider_setup' | 'awaiting_checkout';
}): Promise<BillingOrderRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in before starting checkout.');
  const safeId =
    input.orderId && /^[a-zA-Z0-9_-]{4,128}$/.test(input.orderId)
      ? input.orderId
      : generateId('ord');
  const path = `billingOrders/${safeId}`;
  try {
    await setDoc(doc(db, 'billingOrders', safeId), {
      ownerId: uid,
      plan: 'pro',
      cycle: input.cycle,
      provider: input.provider,
      amountUsd: input.amountUsd,
      currency: input.currency,
      status: input.status,
      createdAt: serverTimestamp(),
    });
    return {
      id: safeId,
      ownerId: uid,
      plan: 'pro',
      cycle: input.cycle,
      provider: input.provider,
      amountUsd: input.amountUsd,
      currency: input.currency,
      status: input.status,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserBillingOrders(uid: string): Promise<BillingOrderRecord[]> {
  const path = 'billingOrders';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        plan: 'pro',
        cycle: data.cycle === 'yearly' ? 'yearly' : 'monthly',
        provider: (data.provider as PaymentProviderId) ?? 'card',
        amountUsd: Number(data.amountUsd ?? 19),
        currency: data.currency === 'PKR' ? 'PKR' : 'USD',
        status:
          data.status === 'awaiting_checkout' ? 'awaiting_checkout' : 'pending_provider_setup',
        createdAt: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- Settings & Personalization ----------

function sanitizeSettingsPayload(raw: UserSettings): Omit<UserSettings, 'updatedAt'> {
  const m = mergeWithDefaultSettings(raw);
  const safeUrl = (v: string, max: number) =>
    /^data:image\/(png|jpeg|webp|svg\+xml)(;utf8|;base64),/.test(v) && v.length <= max ? v : '';
  const clamp = (n: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));

  return {
    branding: {
      customWordmark: m.branding.customWordmark.trim().slice(0, 40),
      lightLogoDataUrl: safeUrl(m.branding.lightLogoDataUrl, 130000),
      darkLogoDataUrl: safeUrl(m.branding.darkLogoDataUrl, 130000),
      faviconDataUrl: safeUrl(m.branding.faviconDataUrl, 45000),
    },
    typography: {
      headingFont: m.typography.headingFont.slice(0, 40) || 'Outfit',
      bodyFont: m.typography.bodyFont.slice(0, 40) || 'Plus Jakarta Sans',
      headingSizePx: clamp(m.typography.headingSizePx, 18, 42),
      bodySizePx: clamp(m.typography.bodySizePx, 12, 20),
      headingWeight: m.typography.headingWeight,
      bodyWeight: m.typography.bodyWeight,
      headingStyle: m.typography.headingStyle,
      bodyStyle: m.typography.bodyStyle,
    },
    theme: {
      mode: m.theme.mode,
      accentColor: HEX_COLOR_RE.test(m.theme.accentColor) ? m.theme.accentColor : '#2563EB',
      backgroundColor: HEX_COLOR_RE.test(m.theme.backgroundColor) ? m.theme.backgroundColor : '#FFFFFF',
      density: m.theme.density,
      radius: m.theme.radius,
      savedThemes: m.theme.savedThemes.slice(0, 10).map((t) => ({
        id: String(t.id).slice(0, 64),
        name: String(t.name).trim().slice(0, 40) || 'Custom Theme',
        mode: t.mode,
        accentColor: HEX_COLOR_RE.test(t.accentColor) ? t.accentColor : '#2563EB',
        backgroundColor: HEX_COLOR_RE.test(t.backgroundColor) ? t.backgroundColor : '#FFFFFF',
        density: t.density,
        radius: t.radius,
      })),
    },
    layout: {
      sidebarPosition: m.layout.sidebarPosition,
      sidebarCollapsed: Boolean(m.layout.sidebarCollapsed),
      dashboardLayout: m.layout.dashboardLayout,
      contentWidth: m.layout.contentWidth,
      showDashboardMetrics: Boolean(m.layout.showDashboardMetrics),
      showHeaderSubtitles: Boolean(m.layout.showHeaderSubtitles),
      showSidebarBadges: Boolean(m.layout.showSidebarBadges),
      showWelcomeBanner: Boolean(m.layout.showWelcomeBanner),
    },
    region: {
      language: m.region.language,
      timezone: (m.region.timezone || 'UTC').slice(0, 64),
      dateFormat: m.region.dateFormat,
      timeFormat: m.region.timeFormat,
      currency: m.region.currency,
    },
    accessibility: {
      textScale: clamp(m.accessibility.textScale, 85, 135),
      highContrast: Boolean(m.accessibility.highContrast),
      reducedMotion: Boolean(m.accessibility.reducedMotion),
      keyboardNavigation: Boolean(m.accessibility.keyboardNavigation),
    },
    notifications: {
      productUpdates: Boolean(m.notifications.productUpdates),
      securityAlerts: Boolean(m.notifications.securityAlerts),
      projectActivity: Boolean(m.notifications.projectActivity),
      billingReceipts: Boolean(m.notifications.billingReceipts),
      weeklyDigest: Boolean(m.notifications.weeklyDigest),
    },
  };
}

export async function getUserSettings(uid: string): Promise<UserSettings | null> {
  const path = `users/${uid}/settings/preferences`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'settings', 'preferences'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<UserSettings> & { updatedAt?: unknown };
    return mergeWithDefaultSettings({
      ...data,
      updatedAt: formatTimestamp(data.updatedAt),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserSettings(uid: string, settings: UserSettings): Promise<UserSettings> {
  const path = `users/${uid}/settings/preferences`;
  try {
    const clean = sanitizeSettingsPayload(settings);
    const ref = doc(db, 'users', uid, 'settings', 'preferences');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...clean,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Tracked Device Sessions ----------

export async function registerDeviceSession(
  uid: string,
  sessionId: string,
  info: { deviceLabel: string; browserLabel: string }
): Promise<boolean> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    const ref = doc(db, 'users', uid, 'sessions', sessionId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      if (data.revoked === true) {
        return false;
      }
      await updateDoc(ref, {
        deviceLabel: info.deviceLabel.slice(0, 80) || 'Browser',
        browserLabel: info.browserLabel.slice(0, 80) || 'Web Browser',
        revoked: false,
        lastActiveAt: serverTimestamp(),
      });
      return true;
    }
    await setDoc(ref, {
      ownerId: uid,
      deviceLabel: info.deviceLabel.slice(0, 80) || 'Browser',
      browserLabel: info.browserLabel.slice(0, 80) || 'Web Browser',
      revoked: false,
      createdAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listDeviceSessions(uid: string): Promise<DeviceSessionRecord[]> {
  const path = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          deviceLabel: String(data.deviceLabel ?? 'Browser'),
          browserLabel: String(data.browserLabel ?? 'Web Browser'),
          revoked: Boolean(data.revoked),
          createdAt: formatTimestamp(data.createdAt),
          lastActiveAt: formatTimestamp(data.lastActiveAt),
        };
      })
      .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function revokeDeviceSession(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'sessions', sessionId), {
      revoked: true,
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeviceSession(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Account Deletion Data Cleanup ----------

export async function deleteUserAccountData(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    // 1. Delete user projects, nested files, versions, and linked publishedSites
    const projectsSnap = await getDocs(
      query(collection(db, 'projects'), where('ownerId', '==', uid), limit(100))
    );
    for (const projDoc of projectsSnap.docs) {
      const [filesSnap, versionsSnap] = await Promise.all([
        getDocs(query(collection(db, 'projects', projDoc.id, 'files'), limit(100))),
        getDocs(query(collection(db, 'projects', projDoc.id, 'versions'), limit(100))),
      ]);
      const batch = writeBatch(db);
      filesSnap.docs.forEach((f) => batch.delete(f.ref));
      versionsSnap.docs.forEach((v) => batch.delete(v.ref));
      const slug = projDoc.data().publishedSlug;
      if (typeof slug === 'string' && /^[a-z0-9-]{3,80}$/.test(slug)) {
        const siteRef = doc(db, 'publishedSites', slug);
        const siteSnap = await getDoc(siteRef);
        if (siteSnap.exists() && siteSnap.data().ownerId === uid) {
          batch.delete(siteRef);
        }
      }
      batch.delete(projDoc.ref);
      await batch.commit();
    }

    // 2. Delete conversations & messages
    const convsSnap = await getDocs(
      query(collection(db, 'conversations'), where('ownerId', '==', uid), limit(100))
    );
    for (const convDoc of convsSnap.docs) {
      const msgsSnap = await getDocs(
        query(collection(db, 'conversations', convDoc.id, 'messages'), limit(200))
      );
      const batch = writeBatch(db);
      msgsSnap.docs.forEach((m) => batch.delete(m.ref));
      batch.delete(convDoc.ref);
      await batch.commit();
    }

    // 3. Delete settings, sessions, folders, activity, exports, and user profile document
    const [sessionsSnap, foldersSnap, activitySnap, exportsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', uid, 'sessions'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'users', uid, 'folders'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'users', uid, 'activity'), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, 'users', uid, 'exports'), where('ownerId', '==', uid), limit(200))),
    ]);
    const cleanupBatch = writeBatch(db);
    sessionsSnap.docs.forEach((s) => cleanupBatch.delete(s.ref));
    foldersSnap.docs.forEach((f) => cleanupBatch.delete(f.ref));
    activitySnap.docs.forEach((a) => cleanupBatch.delete(a.ref));
    exportsSnap.docs.forEach((e) => cleanupBatch.delete(e.ref));
    cleanupBatch.delete(doc(db, 'users', uid, 'settings', 'preferences'));
    cleanupBatch.delete(doc(db, 'users', uid));
    await cleanupBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Command Center: Project Organization ----------

export function sanitizeProjectTags(raw: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = item.trim().replace(/\s+/g, ' ').slice(0, 32);
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
      if (out.length >= 10) break;
    }
  }
  return out;
}

export async function updateProjectOrganization(
  projectId: string,
  updates: {
    title?: string;
    summary?: string;
    folderId?: string;
    pinned?: boolean;
    favorite?: boolean;
    archived?: boolean;
    tags?: string[];
  }
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.title !== undefined) {
      const cleanTitle = updates.title.trim().slice(0, 140);
      if (!cleanTitle) throw new Error('Project title cannot be empty.');
      payload.title = cleanTitle;
    }
    if (updates.summary !== undefined) {
      payload.summary = updates.summary.trim().slice(0, 400);
    }
    if (updates.folderId !== undefined) {
      payload.folderId =
        updates.folderId === '' || /^[a-zA-Z0-9_-]{1,128}$/.test(updates.folderId)
          ? updates.folderId
          : '';
    }
    if (updates.pinned !== undefined) payload.pinned = Boolean(updates.pinned);
    if (updates.favorite !== undefined) payload.favorite = Boolean(updates.favorite);
    if (updates.archived !== undefined) payload.archived = Boolean(updates.archived);
    if (updates.tags !== undefined) payload.tags = sanitizeProjectTags(updates.tags);

    await updateDoc(doc(db, 'projects', projectId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markProjectOpened(projectId: string): Promise<void> {
  if (!projectId || !/^[a-zA-Z0-9_-]{1,128}$/.test(projectId)) return;
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      lastOpenedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal: opening a project should never be blocked by recency timestamp update
  }
}

export async function duplicateProject(source: NexoraProject): Promise<NexoraProject> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to duplicate projects.');

  const sourceFiles = await listProjectFiles(source.id);
  const newTitle = `${source.title} (Copy)`.slice(0, 140);
  const created = await createProjectWithFiles({
    title: newTitle,
    type: source.type,
    summary: source.summary,
    previewHtml: source.previewHtml,
    files: sourceFiles.map((f) => ({
      path: f.path,
      language: f.language,
      content: f.content,
    })),
  });

  if (source.folderId || (source.tags && source.tags.length > 0)) {
    await updateProjectOrganization(created.project.id, {
      ...(source.folderId ? { folderId: source.folderId } : {}),
      ...(source.tags && source.tags.length > 0 ? { tags: source.tags } : {}),
    });
    return {
      ...created.project,
      folderId: source.folderId,
      tags: source.tags,
      pinned: false,
      favorite: false,
      archived: false,
    };
  }
  return created.project;
}

// ---------- Command Center: Custom Folders ----------

export async function listUserFolders(uid: string): Promise<ProjectFolder[]> {
  const path = `users/${uid}/folders`;
  try {
    const q = query(
      collection(db, 'users', uid, 'folders'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          name: String(data.name ?? 'Folder'),
          color: HEX_COLOR_RE.test(String(data.color ?? '')) ? String(data.color) : '#2563EB',
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserFolder(
  uid: string,
  name: string,
  color = '#2563EB'
): Promise<ProjectFolder> {
  const cleanName = name.trim().slice(0, 60);
  if (!cleanName) throw new Error('Folder name is required.');
  const safeColor = HEX_COLOR_RE.test(color) ? color : '#2563EB';
  const id = generateId('fld');
  const path = `users/${uid}/folders/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'folders', id), {
      ownerId: uid,
      name: cleanName,
      color: safeColor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return { id, ownerId: uid, name: cleanName, color: safeColor, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameUserFolder(
  uid: string,
  folderId: string,
  name: string,
  color?: string
): Promise<void> {
  const cleanName = name.trim().slice(0, 60);
  if (!cleanName) throw new Error('Folder name is required.');
  const path = `users/${uid}/folders/${folderId}`;
  try {
    const payload: Record<string, unknown> = {
      name: cleanName,
      updatedAt: serverTimestamp(),
    };
    if (color && HEX_COLOR_RE.test(color)) {
      payload.color = color;
    }
    await updateDoc(doc(db, 'users', uid, 'folders', folderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserFolder(uid: string, folderId: string): Promise<void> {
  const path = `users/${uid}/folders/${folderId}`;
  try {
    // Unfile any projects currently pointing to this folder before removing it
    const projSnap = await getDocs(
      query(collection(db, 'projects'), where('ownerId', '==', uid), limit(100))
    );
    const batch = writeBatch(db);
    projSnap.docs.forEach((p) => {
      if (p.data().folderId === folderId) {
        batch.update(p.ref, { folderId: '', updatedAt: serverTimestamp() });
      }
    });
    batch.delete(doc(db, 'users', uid, 'folders', folderId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Command Center: Activity Center ----------

export async function listUserActivity(uid: string): Promise<ActivityEvent[]> {
  const path = `users/${uid}/activity`;
  try {
    const q = query(
      collection(db, 'users', uid, 'activity'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          kind: (data.kind as ActivityKind) ?? 'project',
          status: (data.status as ActivityStatus) ?? 'completed',
          title: String(data.title ?? 'Activity'),
          detail: String(data.detail ?? ''),
          targetRoute: (data.targetRoute as AppRoute) ?? 'command-center',
          targetId: typeof data.targetId === 'string' ? data.targetId : undefined,
          createdAt: formatTimestamp(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function logUserActivity(
  uid: string,
  input: {
    kind: ActivityKind;
    status: ActivityStatus;
    title: string;
    detail: string;
    targetRoute: AppRoute;
    targetId?: string;
  }
): Promise<ActivityEvent | null> {
  if (!uid) return null;
  const id = generateId('act');
  const path = `users/${uid}/activity/${id}`;
  try {
    const safeTitle = input.title.trim().slice(0, 140) || 'Workspace event';
    const safeDetail = input.detail.trim().slice(0, 400);
    const safeRoute = String(input.targetRoute || 'command-center').slice(0, 40) as AppRoute;
    const safeTargetId =
      input.targetId && /^[a-zA-Z0-9_-]{1,128}$/.test(input.targetId) ? input.targetId : undefined;

    await setDoc(doc(db, 'users', uid, 'activity', id), {
      ownerId: uid,
      kind: input.kind,
      status: input.status,
      title: safeTitle,
      detail: safeDetail,
      targetRoute: safeRoute,
      ...(safeTargetId ? { targetId: safeTargetId } : {}),
      createdAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      kind: input.kind,
      status: input.status,
      title: safeTitle,
      detail: safeDetail,
      targetRoute: safeRoute,
      targetId: safeTargetId,
      createdAt: new Date().toISOString(),
    };
  } catch {
    // Logging must never block the primary user action
    return null;
  }
}

export async function deleteActivityEvent(uid: string, activityId: string): Promise<void> {
  const path = `users/${uid}/activity/${activityId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'activity', activityId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearUserActivity(uid: string): Promise<void> {
  const path = `users/${uid}/activity`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'activity'), where('ownerId', '==', uid), limit(100))
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Universal Save: Project Version History ----------

const ALLOWED_EXPORT_FORMATS: ExportFormat[] = [
  'zip',
  'pdf',
  'pptx',
  'docx',
  'txt',
  'html',
  'css',
  'js',
  'react',
  'json',
  'svg',
  'png',
  'jpg',
];

function capVersionFiles(
  files: Array<{ path: string; language: string; content: string }>,
  previewHtmlLength: number
): ProjectVersionFileSnapshot[] {
  const maxTotalChars = Math.max(120000, 620000 - previewHtmlLength);
  let remaining = maxTotalChars;
  const out: ProjectVersionFileSnapshot[] = [];
  for (const file of files.slice(0, 12)) {
    if (remaining <= 0) break;
    const contentBudget = Math.min(remaining, 120000);
    const safeContent = String(file.content ?? '').slice(0, contentBudget);
    remaining -= safeContent.length;
    out.push({
      path: String(file.path || 'index.html').slice(0, 180),
      language: String(file.language || 'text').slice(0, 40),
      content: safeContent,
    });
  }
  return out;
}

export async function getProjectById(projectId: string): Promise<NexoraProject | null> {
  if (!projectId || !/^[a-zA-Z0-9_-]{1,128}$/.test(projectId)) return null;
  const path = `projects/${projectId}`;
  try {
    const snap = await getDoc(doc(db, 'projects', projectId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      ownerId: String(data.ownerId ?? ''),
      title: String(data.title ?? 'Untitled'),
      type: (data.type as ProjectType) ?? 'web',
      summary: String(data.summary ?? ''),
      previewHtml: typeof data.previewHtml === 'string' ? data.previewHtml : undefined,
      status: data.status === 'published' ? 'published' : 'draft',
      publishedSlug: typeof data.publishedSlug === 'string' ? data.publishedSlug : undefined,
      folderId: typeof data.folderId === 'string' ? data.folderId : undefined,
      pinned: Boolean(data.pinned),
      favorite: Boolean(data.favorite),
      archived: Boolean(data.archived),
      tags: Array.isArray(data.tags)
        ? data.tags.filter((t): t is string => typeof t === 'string').slice(0, 10)
        : [],
      lastOpenedAt:
        data.lastOpenedAt !== undefined ? formatTimestamp(data.lastOpenedAt) : undefined,
      createdAt: formatTimestamp(data.createdAt),
      updatedAt: formatTimestamp(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createProjectVersion(
  projectId: string,
  input: {
    label: string;
    title: string;
    summary: string;
    previewHtml?: string;
    files: Array<{ path: string; language: string; content: string }>;
  }
): Promise<ProjectVersionRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to save project versions.');
  const versionId = generateId('ver');
  const path = `projects/${projectId}/versions/${versionId}`;
  const safePreview = input.previewHtml ? input.previewHtml.slice(0, 195000) : undefined;
  const safeFiles = capVersionFiles(input.files, safePreview ? safePreview.length : 0);
  const safeLabel = input.label.trim().slice(0, 80) || 'Saved Checkpoint';
  const safeTitle = input.title.trim().slice(0, 140) || 'Untitled Project';
  const safeSummary = input.summary.trim().slice(0, 400);
  const safeFileCount = Math.min(50, Math.max(0, Math.floor(input.files.length)));

  try {
    await setDoc(doc(db, 'projects', projectId, 'versions', versionId), {
      ownerId: uid,
      projectId,
      label: safeLabel,
      title: safeTitle,
      summary: safeSummary,
      ...(safePreview !== undefined ? { previewHtml: safePreview } : {}),
      fileCount: safeFileCount,
      files: safeFiles,
      createdAt: serverTimestamp(),
    });
    return {
      id: versionId,
      ownerId: uid,
      projectId,
      label: safeLabel,
      title: safeTitle,
      summary: safeSummary,
      previewHtml: safePreview,
      fileCount: safeFileCount,
      files: safeFiles,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listProjectVersions(projectId: string): Promise<ProjectVersionRecord[]> {
  const path = `projects/${projectId}/versions`;
  try {
    const snap = await getDocs(query(collection(db, 'projects', projectId, 'versions'), limit(40)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const rawFiles = Array.isArray(data.files) ? data.files : [];
        const files: ProjectVersionFileSnapshot[] = rawFiles
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            path: String(item.path ?? 'index.html'),
            language: String(item.language ?? 'text'),
            content: String(item.content ?? ''),
          }));
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          projectId: String(data.projectId ?? projectId),
          label: String(data.label ?? 'Checkpoint'),
          title: String(data.title ?? 'Untitled Project'),
          summary: String(data.summary ?? ''),
          previewHtml: typeof data.previewHtml === 'string' ? data.previewHtml : undefined,
          fileCount: Number(data.fileCount ?? files.length),
          files,
          createdAt: formatTimestamp(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteProjectVersion(projectId: string, versionId: string): Promise<void> {
  const path = `projects/${projectId}/versions/${versionId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'versions', versionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Universal Download Center: Export Records ----------

export async function createExportRecord(
  uid: string,
  input: {
    filename: string;
    format: ExportFormat;
    mimeType: string;
    byteSize: number;
    projectTitle: string;
    projectType: string;
    projectId?: string;
    note?: string;
  }
): Promise<ExportHistoryRecord> {
  const id = generateId('exp');
  const path = `users/${uid}/exports/${id}`;
  const safeFormat: ExportFormat = ALLOWED_EXPORT_FORMATS.includes(input.format)
    ? input.format
    : 'zip';
  const safeFilename = input.filename.trim().slice(0, 160) || `nexora-export.${safeFormat}`;
  const safeMime = input.mimeType.trim().slice(0, 120) || 'application/octet-stream';
  const safeBytes = Math.min(500000000, Math.max(0, Math.round(Number(input.byteSize) || 0)));
  const safeTitle = input.projectTitle.trim().slice(0, 140) || 'Untitled Project';
  const safeType = String(input.projectType || 'project').trim().slice(0, 40);
  const safeProjectId =
    input.projectId && /^[a-zA-Z0-9_-]{1,128}$/.test(input.projectId) ? input.projectId : undefined;
  const safeNote = input.note ? input.note.trim().slice(0, 240) : undefined;

  try {
    await setDoc(doc(db, 'users', uid, 'exports', id), {
      ownerId: uid,
      filename: safeFilename,
      format: safeFormat,
      mimeType: safeMime,
      byteSize: safeBytes,
      projectTitle: safeTitle,
      projectType: safeType,
      ...(safeProjectId ? { projectId: safeProjectId } : {}),
      ...(safeNote ? { note: safeNote } : {}),
      createdAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      filename: safeFilename,
      format: safeFormat,
      mimeType: safeMime,
      byteSize: safeBytes,
      projectTitle: safeTitle,
      projectType: safeType,
      projectId: safeProjectId,
      note: safeNote,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserExports(uid: string): Promise<ExportHistoryRecord[]> {
  const path = `users/${uid}/exports`;
  try {
    const q = query(
      collection(db, 'users', uid, 'exports'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const rawFmt = String(data.format ?? 'zip') as ExportFormat;
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          filename: String(data.filename ?? 'nexora-export.zip'),
          format: ALLOWED_EXPORT_FORMATS.includes(rawFmt) ? rawFmt : 'zip',
          mimeType: String(data.mimeType ?? 'application/octet-stream'),
          byteSize: Number(data.byteSize ?? 0),
          projectTitle: String(data.projectTitle ?? 'Untitled Project'),
          projectType: String(data.projectType ?? 'project'),
          projectId: typeof data.projectId === 'string' ? data.projectId : undefined,
          note: typeof data.note === 'string' ? data.note : undefined,
          createdAt: formatTimestamp(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteExportRecord(uid: string, exportId: string): Promise<void> {
  const path = `users/${uid}/exports/${exportId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'exports', exportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearUserExports(uid: string): Promise<void> {
  const path = `users/${uid}/exports`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'exports'), where('ownerId', '==', uid), limit(100))
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}


