export type AppRoute =
  | 'home'
  | 'auth'
  | 'dashboard'
  | 'command-center'
  | 'downloads'
  | 'chat'
  | 'studio'
  | 'coder'
  | 'builder'
  | 'mobile'
  | 'scanner'
  | 'canvas'
  | 'guardian'
  | 'design-to-code'
  | 'reverse-engineer'
  | 'team'
  | 'presentations'
  | 'database'
  | 'games'
  | 'relay-drift'
  | 'sunward-spire'
  | 'emerald-trick'
  | 'live-translate'
  | 'brand'
  | 'billing'
  | 'profile'
  | 'settings'
  | 'ceo'
  | 'site';

export type AgentId = 'master' | 'web' | 'app' | 'design' | 'writing' | 'research';

export type ResponseMode = 'quick' | 'detailed' | 'study';

export type ProjectType = 'web' | 'app' | 'design' | 'document' | 'presentation' | 'code';

export type PlanTier = 'free' | 'pro';
export type BillingCycle = 'none' | 'monthly' | 'yearly';
export type PaymentProviderId = 'card' | 'jazzcash' | 'easypaisa' | 'international';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  photoURL?: string;
  plan: PlanTier;
  billingCycle: BillingCycle;
  preferredModel?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectFile {
  id: string;
  ownerId: string;
  projectId: string;
  path: string;
  language: string;
  content: string;
  updatedAt?: string;
}

export interface NexoraProject {
  id: string;
  ownerId: string;
  title: string;
  type: ProjectType;
  summary: string;
  previewHtml?: string;
  status: 'draft' | 'published';
  publishedSlug?: string;
  folderId?: string;
  pinned?: boolean;
  favorite?: boolean;
  archived?: boolean;
  tags?: string[];
  lastOpenedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ConversationThread {
  id: string;
  ownerId: string;
  title: string;
  agentId: AgentId;
  modelId: string;
  messageCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  agentId: AgentId;
  agentLabel?: string;
  modelUsed?: string;
  providerUsed?: string;
  fallbackUsed?: boolean;
  delegatedFromMaster?: boolean;
  routingReason?: string;
  responseMode?: ResponseMode;
  attachmentName?: string;
  createdAt?: string;
}

export interface PublishedSiteRecord {
  ownerId: string;
  projectId: string;
  slug: string;
  title: string;
  html: string;
  publishedAt?: string;
  updatedAt?: string;
}

export type PaymentStatus =
  | 'pending_provider_setup'
  | 'awaiting_checkout'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export interface BillingOrderRecord {
  id: string;
  ownerId: string;
  plan: 'pro';
  cycle: 'monthly' | 'yearly';
  provider: PaymentProviderId;
  amountUsd: number;
  amountMinor?: number;
  displayAmount?: string;
  currency: 'USD' | 'PKR';
  status: PaymentStatus;
  invoiceNumber?: string;
  providerTransactionId?: string;
  idempotencyKey?: string;
  failureReason?: string;
  verifiedAt?: string;
  updatedAt?: string;
  createdAt?: string;
  source?: 'server' | 'firestore';
}

export interface BillingProviderInfo {
  id: PaymentProviderId;
  label: string;
  configured: boolean;
  missingEnv: string[];
  webhookPath: string;
  notes: string;
}

export interface SubscriptionEntitlement {
  plan: PlanTier;
  billingCycle: BillingCycle;
  activeOrderId?: string;
  provider?: PaymentProviderId;
  verifiedAt?: string;
  persistenceMode: 'server_memory_until_admin_iam';
}

export interface ModelDescriptor {
  id: string;
  label: string;
  provider: 'google' | 'openai' | 'anthropic';
  description: string;
  available: boolean;
  requiresNote?: string;
}

export interface HealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  models: ModelDescriptor[];
  payments: Record<PaymentProviderId, boolean>;
}

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  textContent?: string;
  base64Data?: string;
}

export interface BuilderBlock {
  id: string;
  type: 'hero' | 'features' | 'split' | 'stats' | 'cta' | 'footer';
  heading: string;
  subheading: string;
  ctaLabel: string;
  accentStyle: 'blue' | 'ink' | 'light';
  items: string[];
}

// ---------- 1. AI Website Scanner ----------

export type DataBasis = 'measured' | 'estimated';

export interface WebsiteScanCategoryScore {
  key: 'design' | 'usability' | 'accessibility' | 'performance' | 'seo';
  label: string;
  score: number;
  basis: DataBasis;
  summary: string;
}

export interface WebsiteScanFinding {
  id: string;
  category: 'design' | 'usability' | 'accessibility' | 'performance' | 'seo' | 'security';
  severity: 'critical' | 'warning' | 'info' | 'pass';
  basis: DataBasis;
  title: string;
  evidence: string;
  suggestion: string;
}

export interface WebsiteScanHeaderCheck {
  name: string;
  present: boolean;
  value?: string;
  impact: string;
}

export interface WebsiteScanMeasured {
  requestedUrl: string;
  finalUrl: string;
  statusCode: number;
  redirectCount: number;
  https: boolean;
  ttfbMs: number;
  loadTimeMs: number;
  htmlBytes: number;
  contentType: string;
  compression: string | null;
  title: string;
  titleLength: number;
  metaDescription: string;
  metaDescriptionLength: number;
  canonical: string | null;
  hasViewport: boolean;
  hasLangAttr: boolean;
  langValue: string | null;
  openGraphTags: string[];
  hasStructuredData: boolean;
  headingCounts: Record<'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6', number>;
  totalImages: number;
  imagesMissingAlt: number;
  totalLinks: number;
  externalLinks: number;
  emptyLinks: number;
  totalForms: number;
  totalInputs: number;
  inputsMissingLabel: number;
  buttonsMissingName: number;
  inlineScripts: number;
  externalScripts: number;
  inlineStyles: number;
  externalStylesheets: number;
  wordCount: number;
  securityHeaders: WebsiteScanHeaderCheck[];
  measuredSeoScore: number;
  measuredAccessibilityScore: number;
  measuredPerformanceScore: number;
}

export interface WebsiteScanReport {
  id: string;
  scannedAt: string;
  measured: WebsiteScanMeasured;
  overallScore: number;
  overallBasis: DataBasis;
  categoryScores: WebsiteScanCategoryScore[];
  findings: WebsiteScanFinding[];
  strengths: string[];
  executiveSummary: string;
  aiAvailable: boolean;
  modelUsed?: string;
  methodologyNote: string;
}

// ---------- 2. NEXORA AI Canvas ----------

export type CanvasNodeKind = 'topic' | 'process' | 'decision' | 'note' | 'group';

export interface CanvasNode {
  id: string;
  kind: CanvasNodeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  body: string;
  color: 'blue' | 'slate' | 'emerald' | 'amber' | 'rose' | 'white';
}

export interface CanvasEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface NexoraCanvasRecord {
  id: string;
  ownerId: string;
  title: string;
  mode: 'mindmap' | 'flowchart' | 'diagram' | 'notes';
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  createdAt: string;
  updatedAt: string;
}

export type CanvasAssistAction = 'generate' | 'expand' | 'improve' | 'organize';

export interface CanvasAssistResult {
  summary: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  modelUsed: string;
  fallbackUsed: boolean;
}

// ---------- 3. One-Click Export ----------

export type ExportFormat =
  | 'zip'
  | 'pdf'
  | 'pptx'
  | 'docx'
  | 'txt'
  | 'html'
  | 'css'
  | 'js'
  | 'react'
  | 'json'
  | 'svg'
  | 'png'
  | 'jpg';

export interface ExportProgressState {
  phase: 'idle' | 'preparing' | 'compressing' | 'done' | 'error';
  percent: number;
  message: string;
  format?: ExportFormat;
  filename?: string;
  byteSize?: number;
  fileCount?: number;
}

// ---------- 4. AI Project Guardian ----------

export type GuardianSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type GuardianCategory = 'security' | 'bug' | 'accessibility' | 'quality';

export interface GuardianSuggestedFix {
  filePath: string;
  originalSnippet: string;
  replacementSnippet: string;
  rationale: string;
}

export interface GuardianFinding {
  id: string;
  severity: GuardianSeverity;
  category: GuardianCategory;
  source: 'static' | 'ai';
  filePath: string;
  line?: number;
  title: string;
  explanation: string;
  suggestion: string;
  suggestedFix?: GuardianSuggestedFix;
}

export interface GuardianAnalysisResult {
  projectTitle: string;
  analyzedAt: string;
  filesScanned: number;
  totalLines: number;
  summary: string;
  countsBySeverity: Record<GuardianSeverity, number>;
  countsByCategory: Record<GuardianCategory, number>;
  findings: GuardianFinding[];
  aiAvailable: boolean;
  modelUsed?: string;
  disclaimer: string;
}

// ---------- 5. Design-to-Code AI ----------

export type DesignCodeTarget = 'html' | 'react';

export interface DesignAnalysisSpec {
  layoutSummary: string;
  colorPalette: Array<{ name: string; hex: string; role: string }>;
  typography: Array<{ role: string; font: string; size: string; weight: string }>;
  spacingNotes: string[];
  componentsDetected: string[];
}

export interface DesignToCodeResult {
  title: string;
  target: DesignCodeTarget;
  analysis: DesignAnalysisSpec;
  previewHtml: string;
  files: Array<{ path: string; language: string; content: string }>;
  modelUsed: string;
  fallbackUsed: boolean;
}

// ---------- 5b. NEXORA AI Reverse Engineer ----------

export type ReverseEngineerTarget = 'html' | 'react';

export interface ReverseEngineerSection {
  name: string;
  purpose: string;
  layoutPattern: string;
  keyElements: string[];
}

export interface ReverseEngineerResult {
  title: string;
  target: ReverseEngineerTarget;
  sourceType: 'url' | 'screenshot';
  sourceReference: string;
  copyrightNote: string;
  analysis: {
    layoutSummary: string;
    pageStructure: ReverseEngineerSection[];
    componentsDetected: string[];
    colorPalette: Array<{ name: string; hex: string; role: string }>;
    typography: Array<{ role: string; font: string; size: string; weight: string }>;
    spacingAndGrid: string[];
    interactiveFeatures: string[];
  };
  measuredSnapshot?: {
    url: string;
    statusCode: number;
    loadTimeMs: number;
    landmarks: string[];
    headingCounts: Record<'h1' | 'h2' | 'h3' | 'h4', number>;
    componentCounts: {
      buttons: number;
      forms: number;
      inputs: number;
      links: number;
      images: number;
      cards: number;
      tables: number;
    };
    extractedColors: string[];
    detectedFonts: string[];
    usesGrid: boolean;
    usesFlexbox: boolean;
    responsiveViewport: boolean;
  };
  previewHtml: string;
  files: Array<{ path: string; language: string; content: string }>;
  documentationMarkdown: string;
  modelUsed: string;
  fallbackUsed: boolean;
}

// ---------- 6. NEXORA Team Workspace ----------

export type TeamRole = 'owner' | 'admin' | 'editor' | 'viewer';

export interface TeamMemberRecord {
  uid: string;
  email: string;
  displayName: string;
  role: TeamRole;
  joinedAt: string;
}

export interface TeamInviteSummary {
  id: string;
  email: string;
  role: Exclude<TeamRole, 'owner'>;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  status: 'pending' | 'accepted' | 'revoked';
}

export interface TeamSharedProject {
  id: string;
  workspaceId: string;
  title: string;
  type: ProjectType;
  visibility: 'private' | 'workspace';
  status: 'active' | 'in_review' | 'completed';
  summary: string;
  ownerUid: string;
  ownerEmail: string;
  updatedAt: string;
  createdAt: string;
}

export interface TeamComment {
  id: string;
  workspaceId: string;
  projectId: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  body: string;
  createdAt: string;
}

export interface TeamActivityItem {
  id: string;
  workspaceId: string;
  actorName: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface TeamWorkspaceRecord {
  id: string;
  name: string;
  description: string;
  ownerUid: string;
  members: TeamMemberRecord[];
  invites: TeamInviteSummary[];
  projects: TeamSharedProject[];
  comments: TeamComment[];
  activity: TeamActivityItem[];
  myRole: TeamRole;
  createdAt: string;
  updatedAt: string;
}

// ---------- 7. AI Presentation Maker ----------

export type PresentationThemeId = 'executive-navy' | 'electric-blue' | 'minimal-light' | 'slate-modern';
export type PresentationLayoutStyle = 'balanced' | 'visual' | 'data';
export type SlideLayoutKind = 'title' | 'bullets' | 'two_column' | 'metrics' | 'process' | 'closing';

export interface PresentationSlide {
  id: string;
  layout: SlideLayoutKind;
  title: string;
  subtitle?: string;
  bullets: string[];
  metrics?: Array<{ label: string; value: string }>;
  diagramSteps?: string[];
  speakerNotes?: string;
}

export interface PresentationDeck {
  id: string;
  ownerId: string;
  title: string;
  subtitle: string;
  theme: PresentationThemeId;
  layoutStyle: PresentationLayoutStyle;
  slides: PresentationSlide[];
  modelUsed?: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- 8. NEXORA Smart Database ----------

export interface DbFieldSpec {
  id: string;
  name: string;
  type: 'uuid' | 'text' | 'varchar(255)' | 'integer' | 'bigint' | 'numeric(12,2)' | 'boolean' | 'timestamp' | 'jsonb';
  primaryKey: boolean;
  nullable: boolean;
  unique: boolean;
  defaultValue?: string;
}

export interface DbTableSpec {
  id: string;
  name: string;
  description: string;
  x: number;
  y: number;
  fields: DbFieldSpec[];
}

export interface DbRelationSpec {
  id: string;
  fromTableId: string;
  fromField: string;
  toTableId: string;
  toField: string;
  cardinality: '1:1' | '1:N' | 'N:M';
}

export interface SmartDatabaseSchema {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  tables: DbTableSpec[];
  relations: DbRelationSpec[];
  updatedAt: string;
  createdAt: string;
}

export interface DatabaseBackupRecord {
  id: string;
  label: string;
  createdAt: string;
  schema: SmartDatabaseSchema;
}

export interface DatabaseConnectionStatus {
  postgresConfigured: boolean;
  mysqlConfigured: boolean;
  sqlitePathConfigured: boolean;
  firebaseAdminConfigured: boolean;
  providers: Array<{
    id: string;
    label: string;
    configured: boolean;
    envKeys: string[];
    note: string;
  }>;
}

// ---------- 9. NEXORA AI Game Studio ----------

export interface GameConfigSpec {
  playerName: string;
  playerColor: string;
  enemyColor: string;
  accentColor: string;
  bgColor: string;
  levelTitle: string;
  speed: number;
  lives: number;
  difficulty: 'easy' | 'normal' | 'hard';
  soundEnabled: boolean;
}

export interface GameAssetItem {
  id: string;
  name: string;
  kind: 'player' | 'enemy' | 'pickup' | 'background';
  color: string;
  svgMarkup: string;
}

export interface GameProjectRecord {
  id: string;
  ownerId: string;
  title: string;
  genre: 'arcade' | 'shooter' | 'catcher' | 'runner' | 'puzzle' | 'platformer';
  description: string;
  controls: string;
  config: GameConfigSpec;
  assets: GameAssetItem[];
  gameHtml: string;
  modelUsed?: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- 10. NEXORA AI Brand Studio ----------

export interface BrandLogoConcept {
  id: string;
  name: string;
  rationale: string;
  svgMarkup: string;
}

export interface BrandPaletteItem {
  name: string;
  hex: string;
  usage: string;
}

export interface BrandIdentityRecord {
  id: string;
  ownerId: string;
  brandName: string;
  industry: string;
  tagline: string;
  taglineOptions: string[];
  mission: string;
  voiceTone: string;
  palette: BrandPaletteItem[];
  typography: {
    displayFont: string;
    bodyFont: string;
    monoFont: string;
    notes: string;
  };
  dos: string[];
  donts: string[];
  logos: BrandLogoConcept[];
  selectedLogoId: string;
  logoLayout: 'horizontal' | 'stacked' | 'icon';
  logoScale: number;
  modelUsed?: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- 11. Settings & Personalization Center ----------

export type ThemeMode = 'light' | 'dark' | 'system';
export type InterfaceDensity = 'compact' | 'comfortable' | 'spacious';
export type BorderRadiusPreset = 'sharp' | 'soft' | 'rounded' | 'pill';
export type SidebarPosition = 'left' | 'right';
export type DashboardLayoutMode = 'grid' | 'compact' | 'list';
export type ContentWidthPreset = 'narrow' | 'standard' | 'wide' | 'full';
export type SupportedLanguage = 'en' | 'es' | 'fr' | 'de' | 'ar' | 'ur' | 'pt' | 'zh';
export type DateFormatPreset = 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MMM D, YYYY';
export type TimeFormatPreset = '12h' | '24h';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'PKR' | 'INR' | 'AED' | 'CAD';
export type FontWeightPreset = '400' | '500' | '600' | '700';
export type FontStylePreset = 'normal' | 'italic';

export interface BrandingSettings {
  customWordmark: string;
  lightLogoDataUrl: string;
  darkLogoDataUrl: string;
  faviconDataUrl: string;
}

export interface TypographySettings {
  headingFont: string;
  bodyFont: string;
  headingSizePx: number;
  bodySizePx: number;
  headingWeight: FontWeightPreset;
  bodyWeight: FontWeightPreset;
  headingStyle: FontStylePreset;
  bodyStyle: FontStylePreset;
}

export interface SavedThemePreset {
  id: string;
  name: string;
  mode: ThemeMode;
  accentColor: string;
  backgroundColor: string;
  density: InterfaceDensity;
  radius: BorderRadiusPreset;
}

export interface ThemeSettings {
  mode: ThemeMode;
  accentColor: string;
  backgroundColor: string;
  density: InterfaceDensity;
  radius: BorderRadiusPreset;
  savedThemes: SavedThemePreset[];
}

export interface LayoutSettings {
  sidebarPosition: SidebarPosition;
  sidebarCollapsed: boolean;
  dashboardLayout: DashboardLayoutMode;
  contentWidth: ContentWidthPreset;
  showDashboardMetrics: boolean;
  showHeaderSubtitles: boolean;
  showSidebarBadges: boolean;
  showWelcomeBanner: boolean;
}

export interface RegionSettings {
  language: SupportedLanguage;
  timezone: string;
  dateFormat: DateFormatPreset;
  timeFormat: TimeFormatPreset;
  currency: CurrencyCode;
}

export interface AccessibilitySettings {
  textScale: number;
  highContrast: boolean;
  reducedMotion: boolean;
  keyboardNavigation: boolean;
}

export interface NotificationSettings {
  productUpdates: boolean;
  securityAlerts: boolean;
  projectActivity: boolean;
  billingReceipts: boolean;
  weeklyDigest: boolean;
}

export interface UserSettings {
  branding: BrandingSettings;
  typography: TypographySettings;
  theme: ThemeSettings;
  layout: LayoutSettings;
  region: RegionSettings;
  accessibility: AccessibilitySettings;
  notifications: NotificationSettings;
  updatedAt?: string;
}

export interface DeviceSessionRecord {
  id: string;
  ownerId: string;
  deviceLabel: string;
  browserLabel: string;
  createdAt: string;
  lastActiveAt: string;
  revoked: boolean;
}

// ---------- 12. NEXORA Command Center ----------

export interface ProjectFolder {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export type ActivityKind =
  | 'project'
  | 'folder'
  | 'chat'
  | 'search'
  | 'navigation'
  | 'export'
  | 'error';

export type ActivityStatus = 'completed' | 'ongoing' | 'updated' | 'error';

export interface ActivityEvent {
  id: string;
  ownerId: string;
  kind: ActivityKind;
  status: ActivityStatus;
  title: string;
  detail: string;
  targetRoute: AppRoute;
  targetId?: string;
  createdAt: string;
}

export type GlobalSearchResultKind = 'project' | 'file' | 'conversation' | 'tool';

export interface GlobalSearchResult {
  id: string;
  kind: GlobalSearchResultKind;
  title: string;
  subtitle: string;
  date?: string;
  projectType?: ProjectType;
  project?: NexoraProject;
  conversationId?: string;
  route?: AppRoute;
  matchedSnippet?: string;
}

// ---------- 13. Universal Save, Version History & Download Center ----------

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

export interface ProjectVersionFileSnapshot {
  path: string;
  language: string;
  content: string;
}

export interface ProjectVersionRecord {
  id: string;
  ownerId: string;
  projectId: string;
  label: string;
  title: string;
  summary: string;
  previewHtml?: string;
  fileCount: number;
  files: ProjectVersionFileSnapshot[];
  createdAt: string;
}

export interface ExportHistoryRecord {
  id: string;
  ownerId: string;
  filename: string;
  format: ExportFormat;
  mimeType: string;
  byteSize: number;
  projectTitle: string;
  projectType: string;
  projectId?: string;
  note?: string;
  createdAt: string;
  hasLocalBlob?: boolean;
}

// ---------- 14. Subscriptions, Entitlements & Founder/CEO Governance ----------

export type PlatformRole = 'user' | 'admin' | 'founder_ceo';

export type FeatureKey =
  | 'ai_chat'
  | 'basic_builders'
  | 'website_scanner'
  | 'ai_canvas'
  | 'presentations'
  | 'brand_studio'
  | 'reverse_engineer'
  | 'design_to_code'
  | 'smart_database'
  | 'team_workspace'
  | 'project_guardian'
  | 'game_studio'
  | 'advanced_exports'
  | 'live_translate'
  | 'games_arcade';

export type FeatureAccessTier = 'free' | 'pro';

export interface PlanLimitsConfig {
  aiChatDailyLimit: number;
  basicBuilderDailyLimit: number;
  websiteScanDailyLimit: number;
  canvasSaveLimit: number;
  maxProjects: number;
  maxStorageMb: number;
}

export interface PlanDefinition {
  id: 'free' | 'pro';
  name: string;
  tagline: string;
  monthlyUsd: number;
  yearlyUsd: number;
  monthlyPkr: number;
  yearlyPkr: number;
  limits: PlanLimitsConfig;
  highlights: string[];
}

export interface PlatformFeatureFlag {
  key: FeatureKey;
  label: string;
  description: string;
  category: 'creation' | 'engineering' | 'collaboration' | 'exports' | 'games' | 'core';
  enabled: boolean;
  requiredPlan: FeatureAccessTier;
  updatedAt: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
  published: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSystemSettings {
  platformName: string;
  supportEmail: string;
  signupsEnabled: boolean;
  maintenanceBanner: string;
  maintenanceEnabled: boolean;
  defaultNewUserPlan: 'free';
  updatedAt: string;
}

export interface PlatformPublicConfig {
  plans: {
    free: PlanDefinition;
    pro: PlanDefinition;
  };
  features: PlatformFeatureFlag[];
  announcements: PlatformAnnouncement[];
  system: PlatformSystemSettings;
  founderConfigured: boolean;
  setupSecretConfigured: boolean;
  founderIdentity: {
    displayName: string;
    title: string;
    configured: boolean;
  };
}

export interface PlatformMeState {
  uid: string | null;
  email: string;
  role: PlatformRole;
  isFounderCeo: boolean;
  isAdmin: boolean;
  founderTitle: string;
  subscriptionPlan: 'free' | 'pro';
  effectivePlan: 'free' | 'pro';
  billingCycle: 'none' | 'monthly' | 'yearly';
  hasPermanentAdminAccess: boolean;
  manualOverrideActive: boolean;
  usageToday: {
    aiChat: number;
    basicBuilder: number;
    websiteScan: number;
    advancedAi: number;
  };
  limits: PlanLimitsConfig;
  allowedFeatures: FeatureKey[];
}

export interface ManagedUserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: PlatformRole;
  plan: 'free' | 'pro';
  billingCycle: 'none' | 'monthly' | 'yearly';
  manualOverride: boolean;
  totalRequests: number;
  requestsToday: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: PlatformRole;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface SecurityAlertRecord {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: 'auth' | 'rbac' | 'setup' | 'billing' | 'system';
  title: string;
  detail: string;
  actorInfo: string;
  resolved: boolean;
  createdAt: string;
  resolvedAt?: string;
}

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportTicketRecord {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  ownerName: string;
  subject: string;
  category: 'billing' | 'technical' | 'account' | 'feature' | 'other';
  message: string;
  status: SupportTicketStatus;
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CeoOverviewData {
  metrics: {
    totalUsers: number;
    proUsers: number;
    freeUsers: number;
    adminUsers: number;
    totalVerifiedRevenueUsd: number;
    pendingOrdersCount: number;
    paidOrdersCount: number;
    refundedOrdersCount: number;
    totalApiRequests: number;
    enabledFeaturesCount: number;
    totalFeaturesCount: number;
    openTicketsCount: number;
    unresolvedAlertsCount: number;
  };
  usageByFeature: Array<{ featureKey: string; label: string; count: number }>;
  founder: {
    uid: string;
    email: string;
    displayName: string;
    title: string;
    claimedAt: string;
    setupSecretConfigured: boolean;
  };
  users: ManagedUserRecord[];
  orders: BillingOrderRecord[];
  plans: {
    free: PlanDefinition;
    pro: PlanDefinition;
  };
  features: PlatformFeatureFlag[];
  announcements: PlatformAnnouncement[];
  system: PlatformSystemSettings;
  auditLogs: AuditLogEntry[];
  securityAlerts: SecurityAlertRecord[];
  tickets: SupportTicketRecord[];
}


