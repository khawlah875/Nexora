import type {
  AgentId,
  AttachmentPayload,
  BillingOrderRecord,
  BillingProviderInfo,
  BrandIdentityRecord,
  CanvasAssistAction,
  CanvasAssistResult,
  CanvasEdge,
  CanvasNode,
  DatabaseConnectionStatus,
  DesignCodeTarget,
  DesignToCodeResult,
  GameProjectRecord,
  GuardianAnalysisResult,
  HealthStatus,
  PaymentProviderId,
  PaymentStatus,
  PresentationDeck,
  PresentationLayoutStyle,
  PresentationSlide,
  PresentationThemeId,
  ProjectType,
  ResponseMode,
  SmartDatabaseSchema,
  SubscriptionEntitlement,
  CeoOverviewData,
  FeatureAccessTier,
  PlatformMeState,
  PlatformPublicConfig,
  PlanLimitsConfig,
  SupportTicketRecord,
  SupportTicketStatus,
  TeamRole,
  TeamWorkspaceRecord,
  WebsiteScanReport,
} from '../types/platform';

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload?.error || `Request failed (${response.status})`);
  }
  return payload;
}

function buildAuthHeaders(idToken?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

export async function fetchHealthStatus(): Promise<HealthStatus> {
  const response = await fetch('/api/health');
  return parseJsonOrThrow<HealthStatus>(response);
}

export interface ChatApiResult {
  reply: string;
  agentId: Exclude<AgentId, 'master'>;
  agentLabel: string;
  delegatedFromMaster: boolean;
  routingReason?: string;
  responseMode?: ResponseMode;
  providerUsed?: string;
  modelUsed: string;
  fallbackUsed: boolean;
}

export async function sendAiChat(input: {
  message: string;
  agentId: AgentId;
  modelId: string;
  responseMode?: ResponseMode;
  customSystemInstruction?: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  attachment?: AttachmentPayload;
}): Promise<ChatApiResult> {
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<ChatApiResult>(response);
}

export interface ArtifactApiResult {
  title: string;
  summary: string;
  previewHtml: string;
  files: Array<{ path: string; language: string; content: string }>;
  modelUsed: string;
  fallbackUsed: boolean;
}

export async function generateStudioArtifact(input: {
  prompt: string;
  type: ProjectType;
  title?: string;
  modelId?: string;
}): Promise<ArtifactApiResult> {
  const response = await fetch('/api/ai/generate-artifact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<ArtifactApiResult>(response);
}

export interface DebugApiResult {
  diagnosis: string;
  issues: string[];
  fixedCode: string;
  modelUsed: string;
  fallbackUsed: boolean;
}

export async function requestCodeDebug(input: {
  code: string;
  language: string;
  errorMessage?: string;
  filePath?: string;
}): Promise<DebugApiResult> {
  const response = await fetch('/api/ai/debug-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<DebugApiResult>(response);
}

export interface BillingStatusResult {
  entitlement: SubscriptionEntitlement;
  providers: BillingProviderInfo[];
  orders: BillingOrderRecord[];
  webhookBaseUrl: string;
  serverPersistenceNote: string;
}

export async function fetchBillingStatus(idToken: string): Promise<BillingStatusResult> {
  const response = await fetch('/api/payments/status', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  return parseJsonOrThrow<BillingStatusResult>(response);
}

export interface CheckoutFormPayload {
  actionUrl: string;
  method: 'POST';
  fields: Record<string, string>;
}

export interface CheckoutApiResult {
  orderId: string;
  invoiceNumber: string;
  idempotencyKey: string;
  duplicate?: boolean;
  provider: PaymentProviderId;
  label: string;
  cycle: 'monthly' | 'yearly';
  amountUsd: number;
  amountMinor: number;
  displayAmount: string;
  currency: 'USD' | 'PKR';
  configured: boolean;
  status: PaymentStatus;
  missingEnv: string[];
  webhookUrl: string;
  checkoutUrl?: string;
  formPayload?: CheckoutFormPayload;
  message: string;
}

export async function initiatePaymentCheckout(
  input: {
    provider: PaymentProviderId;
    cycle: 'monthly' | 'yearly';
    idempotencyKey: string;
  },
  idToken: string
): Promise<CheckoutApiResult> {
  const response = await fetch('/api/payments/checkout', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<CheckoutApiResult>(response);
}

export interface VerifyPaymentResult {
  order: BillingOrderRecord;
  entitlement: SubscriptionEntitlement;
  verified: boolean;
  message: string;
}

export async function verifyPaymentOrder(
  input: {
    orderId: string;
    providerSessionId?: string;
    returnedState?: 'cancelled' | 'failed';
  },
  idToken: string
): Promise<VerifyPaymentResult> {
  const response = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<VerifyPaymentResult>(response);
}

export async function downloadPaymentInvoice(orderId: string, idToken: string): Promise<void> {
  const response = await fetch(`/api/payments/orders/${encodeURIComponent(orderId)}/invoice`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Unable to download invoice (${response.status})`);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || `NEXORA-Invoice-${orderId}.html`;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

// ---------- AI Website Scanner ----------

export async function scanWebsiteUrl(url: string): Promise<WebsiteScanReport> {
  const response = await fetch('/api/ai/scan-website', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  return parseJsonOrThrow<WebsiteScanReport>(response);
}

// ---------- NEXORA AI Canvas ----------

export async function requestCanvasAssist(input: {
  action: CanvasAssistAction;
  prompt: string;
  mode: 'mindmap' | 'flowchart' | 'diagram' | 'notes';
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  selectedNodeId?: string;
}): Promise<CanvasAssistResult> {
  const response = await fetch('/api/ai/canvas-assist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<CanvasAssistResult>(response);
}

// ---------- AI Project Guardian ----------

export async function analyzeProjectGuardian(
  input: {
    projectTitle: string;
    files: Array<{ path: string; language?: string; content: string }>;
  },
  idToken?: string
): Promise<GuardianAnalysisResult> {
  const response = await fetch('/api/ai/guardian-analyze', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<GuardianAnalysisResult>(response);
}

// ---------- 1. Design-to-Code AI ----------

export async function convertDesignToCode(
  input: {
    prompt: string;
    target: DesignCodeTarget;
    imageBase64?: string;
    imageMimeType?: string;
    designTextContent?: string;
    fileName?: string;
  },
  idToken?: string
): Promise<DesignToCodeResult> {
  const response = await fetch('/api/ai/design-to-code', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<DesignToCodeResult>(response);
}

export async function reverseEngineerFrontend(
  input: {
    sourceMode: 'url' | 'screenshot';
    url?: string;
    ownershipConfirmed?: boolean;
    imageBase64?: string;
    imageMimeType?: string;
    fileName?: string;
    target: 'html' | 'react';
    brandName?: string;
    accentColor?: string;
    notes?: string;
  },
  idToken?: string
): Promise<import('../types/platform').ReverseEngineerResult> {
  const response = await fetch('/api/ai/reverse-engineer', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<import('../types/platform').ReverseEngineerResult>(response);
}

// ---------- 2. NEXORA Team Workspace (Authenticated Server RBAC) ----------

export async function listTeamWorkspaces(idToken: string): Promise<TeamWorkspaceRecord[]> {
  const response = await fetch('/api/team/workspaces', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await parseJsonOrThrow<{ workspaces: TeamWorkspaceRecord[] }>(response);
  return data.workspaces;
}

export async function createTeamWorkspace(
  input: { name: string; description: string },
  idToken: string
): Promise<TeamWorkspaceRecord> {
  const response = await fetch('/api/team/workspaces', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ workspace: TeamWorkspaceRecord }>(response);
  return data.workspace;
}

export async function createTeamInvite(
  workspaceId: string,
  input: { email: string; role: Exclude<TeamRole, 'owner'> },
  idToken: string
): Promise<{ inviteUrl: string; inviteToken: string; expiresAt: string; workspace: TeamWorkspaceRecord }> {
  const response = await fetch(`/api/team/workspaces/${encodeURIComponent(workspaceId)}/invites`, {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow(response);
}

export async function acceptTeamInvite(
  token: string,
  idToken: string
): Promise<TeamWorkspaceRecord> {
  const response = await fetch('/api/team/invites/accept', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify({ token }),
  });
  const data = await parseJsonOrThrow<{ workspace: TeamWorkspaceRecord }>(response);
  return data.workspace;
}

export async function updateTeamMemberRole(
  workspaceId: string,
  memberUid: string,
  role: Exclude<TeamRole, 'owner'>,
  idToken: string
): Promise<TeamWorkspaceRecord> {
  const response = await fetch(
    `/api/team/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberUid)}`,
    {
      method: 'PATCH',
      headers: buildAuthHeaders(idToken),
      body: JSON.stringify({ role }),
    }
  );
  const data = await parseJsonOrThrow<{ workspace: TeamWorkspaceRecord }>(response);
  return data.workspace;
}

export async function shareTeamProject(
  workspaceId: string,
  input: { title: string; type: ProjectType; visibility: 'private' | 'workspace'; summary: string },
  idToken: string
): Promise<TeamWorkspaceRecord> {
  const response = await fetch(`/api/team/workspaces/${encodeURIComponent(workspaceId)}/projects`, {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ workspace: TeamWorkspaceRecord }>(response);
  return data.workspace;
}

export async function updateTeamProject(
  workspaceId: string,
  projectId: string,
  input: { status?: 'active' | 'in_review' | 'completed'; visibility?: 'private' | 'workspace' },
  idToken: string
): Promise<TeamWorkspaceRecord> {
  const response = await fetch(
    `/api/team/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
    {
      method: 'PATCH',
      headers: buildAuthHeaders(idToken),
      body: JSON.stringify(input),
    }
  );
  const data = await parseJsonOrThrow<{ workspace: TeamWorkspaceRecord }>(response);
  return data.workspace;
}

export async function postTeamComment(
  workspaceId: string,
  projectId: string,
  body: string,
  idToken: string
): Promise<TeamWorkspaceRecord> {
  const response = await fetch(
    `/api/team/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/comments`,
    {
      method: 'POST',
      headers: buildAuthHeaders(idToken),
      body: JSON.stringify({ body }),
    }
  );
  const data = await parseJsonOrThrow<{ workspace: TeamWorkspaceRecord }>(response);
  return data.workspace;
}

// ---------- 3. AI Presentation Maker ----------

export async function generatePresentationDeck(input: {
  prompt: string;
  sourceDocument?: string;
  theme: PresentationThemeId;
  layoutStyle: PresentationLayoutStyle;
  slideCount: number;
}): Promise<Omit<PresentationDeck, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> {
  const response = await fetch('/api/ai/presentation-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow(response);
}

export async function improvePresentationSlide(input: {
  deckTitle: string;
  slide: PresentationSlide;
  instruction: string;
}): Promise<{ slide: PresentationSlide; modelUsed: string }> {
  const response = await fetch('/api/ai/presentation-improve-slide', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow(response);
}

// ---------- 4. NEXORA Smart Database ----------

export async function fetchDatabaseStatus(): Promise<DatabaseConnectionStatus> {
  const response = await fetch('/api/database/status');
  return parseJsonOrThrow<DatabaseConnectionStatus>(response);
}

export async function suggestDatabaseSchema(
  input: {
    prompt: string;
    existingSchema?: SmartDatabaseSchema;
  },
  idToken?: string
): Promise<{
  name: string;
  description: string;
  rationale: string;
  tables: SmartDatabaseSchema['tables'];
  relations: SmartDatabaseSchema['relations'];
  modelUsed: string;
}> {
  const response = await fetch('/api/ai/database-suggest', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow(response);
}

// ---------- 5. NEXORA AI Game Studio ----------

export async function generatePlayableGame(
  input: {
    prompt: string;
    genre: GameProjectRecord['genre'];
    difficulty: 'easy' | 'normal' | 'hard';
    primaryColor: string;
  },
  idToken?: string
): Promise<Omit<GameProjectRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> {
  const response = await fetch('/api/ai/game-generate', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow(response);
}

// ---------- 6. NEXORA AI Brand Studio ----------

export async function generateBrandIdentity(input: {
  brandName: string;
  industry: string;
  audience: string;
  tone: string;
  styleHint: string;
}): Promise<Omit<BrandIdentityRecord, 'id' | 'ownerId' | 'selectedLogoId' | 'logoLayout' | 'logoScale' | 'createdAt' | 'updatedAt'>> {
  const response = await fetch('/api/ai/brand-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow(response);
}

// ---------- 7. Platform Governance, Plans, Support & CEO Control Center ----------

function buildCeoHeaders(idToken: string, ceoSessionToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
  if (ceoSessionToken) {
    headers['X-CEO-Token'] = ceoSessionToken;
  }
  return headers;
}

export async function fetchPlatformConfig(): Promise<PlatformPublicConfig> {
  const response = await fetch('/api/platform/config');
  return parseJsonOrThrow<PlatformPublicConfig>(response);
}

export async function fetchPlatformMe(
  idToken?: string,
  displayName?: string
): Promise<PlatformMeState> {
  const headers: Record<string, string> = {};
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  if (displayName) headers['X-Display-Name'] = displayName;
  const response = await fetch('/api/platform/me', { headers });
  return parseJsonOrThrow<PlatformMeState>(response);
}

export async function downgradeToFreePlan(idToken: string): Promise<{
  ok: boolean;
  entitlement: SubscriptionEntitlement;
  message: string;
}> {
  const response = await fetch('/api/payments/downgrade', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
  });
  return parseJsonOrThrow(response);
}

export async function listMySupportTickets(idToken: string): Promise<SupportTicketRecord[]> {
  const response = await fetch('/api/support/tickets', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await parseJsonOrThrow<{ tickets: SupportTicketRecord[] }>(response);
  return data.tickets;
}

export async function submitSupportTicket(
  input: {
    subject: string;
    category: SupportTicketRecord['category'];
    message: string;
  },
  idToken: string
): Promise<SupportTicketRecord> {
  const response = await fetch('/api/support/tickets', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ ticket: SupportTicketRecord }>(response);
  return data.ticket;
}

export async function claimFounderAccount(
  input: {
    displayName: string;
    title: string;
    passphrase: string;
    setupSecret?: string;
  },
  idToken: string
): Promise<{ ceoSessionToken: string; expiresAt: number; overview: CeoOverviewData }> {
  const response = await fetch('/api/ceo/claim', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow(response);
}

export async function unlockCeoSession(
  passphrase: string,
  idToken: string
): Promise<{ ceoSessionToken: string; expiresAt: number; overview: CeoOverviewData }> {
  const response = await fetch('/api/ceo/unlock', {
    method: 'POST',
    headers: buildAuthHeaders(idToken),
    body: JSON.stringify({ passphrase }),
  });
  return parseJsonOrThrow(response);
}

export async function lockCeoSession(idToken: string, ceoSessionToken: string): Promise<void> {
  await fetch('/api/ceo/lock', {
    method: 'POST',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
  }).catch(() => {});
}

export async function fetchCeoOverview(
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch('/api/ceo/overview', {
    headers: buildCeoHeaders(idToken, ceoSessionToken),
  });
  return parseJsonOrThrow<CeoOverviewData>(response);
}

export async function ceoUpdateUserAccess(
  targetUid: string,
  input: {
    role?: 'user' | 'admin';
    planOverride?: 'none' | 'free' | 'pro';
    billingCycle?: 'none' | 'monthly' | 'yearly';
  },
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch(`/api/ceo/users/${encodeURIComponent(targetUid)}`, {
    method: 'PATCH',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ overview: CeoOverviewData }>(response);
  return data.overview;
}

export async function ceoUpdatePlan(
  input: {
    planId: 'free' | 'pro';
    name: string;
    tagline: string;
    monthlyUsd: number;
    yearlyUsd: number;
    monthlyPkr: number;
    yearlyPkr: number;
    limits: PlanLimitsConfig;
  },
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch('/api/ceo/plans', {
    method: 'PATCH',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ overview: CeoOverviewData }>(response);
  return data.overview;
}

export async function ceoUpdateFeature(
  featureKey: string,
  input: { enabled?: boolean; requiredPlan?: FeatureAccessTier },
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch(`/api/ceo/features/${encodeURIComponent(featureKey)}`, {
    method: 'PATCH',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ overview: CeoOverviewData }>(response);
  return data.overview;
}

export async function ceoCreateAnnouncement(
  input: { title: string; message: string; tone: 'info' | 'success' | 'warning'; published: boolean },
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch('/api/ceo/announcements', {
    method: 'POST',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ overview: CeoOverviewData }>(response);
  return data.overview;
}

export async function ceoToggleAnnouncement(
  id: string,
  published: boolean,
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch(`/api/ceo/announcements/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
    body: JSON.stringify({ published }),
  });
  const data = await parseJsonOrThrow<{ overview: CeoOverviewData }>(response);
  return data.overview;
}

export async function ceoDeleteAnnouncement(
  id: string,
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch(`/api/ceo/announcements/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
  });
  const data = await parseJsonOrThrow<{ overview: CeoOverviewData }>(response);
  return data.overview;
}

export async function ceoUpdateSystemSettings(
  input: {
    platformName: string;
    supportEmail: string;
    signupsEnabled: boolean;
    maintenanceBanner: string;
    maintenanceEnabled: boolean;
  },
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch('/api/ceo/system', {
    method: 'PATCH',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ overview: CeoOverviewData }>(response);
  return data.overview;
}

export async function ceoResolveSecurityAlert(
  id: string,
  resolved: boolean,
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch(`/api/ceo/security-alerts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
    body: JSON.stringify({ resolved }),
  });
  const data = await parseJsonOrThrow<{ overview: CeoOverviewData }>(response);
  return data.overview;
}

export async function ceoUpdateSupportTicket(
  id: string,
  input: { status: SupportTicketStatus; adminReply?: string },
  idToken: string,
  ceoSessionToken: string
): Promise<CeoOverviewData> {
  const response = await fetch(`/api/ceo/tickets/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: buildCeoHeaders(idToken, ceoSessionToken),
    body: JSON.stringify(input),
  });
  const data = await parseJsonOrThrow<{ overview: CeoOverviewData }>(response);
  return data.overview;
}

